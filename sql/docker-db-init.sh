#!/bin/sh
set -eu
# Старый образ mssql-tools (/opt/mssql-tools/bin/sqlcmd) даёт SqlState 24000 на части скриптов; tools18 стабилен.
SQLCMD=/opt/mssql-tools18/bin/sqlcmd
CONN="-S db -U sa -P StrongPass_2026! -C"

echo "docker-db-init: ожидание доступности SQL Server (db:1433)…"
i=0
while [ "$i" -lt 120 ]; do
  if "$SQLCMD" $CONN -Q "SET NOCOUNT ON; SELECT 1" >/dev/null 2>&1; then
    echo "docker-db-init: подключение к master установлено."
    break
  fi
  i=$((i + 1))
  sleep 1
done
if ! "$SQLCMD" $CONN -Q "SET NOCOUNT ON; SELECT 1" >/dev/null 2>&1; then
  echo "docker-db-init: ошибка — за 120 с не удалось выполнить SELECT 1 на master." >&2
  exit 1
fi

"$SQLCMD" $CONN -Q "IF NOT EXISTS (SELECT 1 FROM sys.databases WHERE name = N'ZooHotelDB') CREATE DATABASE ZooHotelDB"

# 01/02 только для пустой БД. Если том mssql_data уже содержит схему, повторный 01 даёт
# «already an object», дубликаты ключей, DELETE Users → FK ConfirmedBy и т.д.
NI_OUT=/tmp/needs_init_out.txt
NI_ERR=/tmp/needs_init_err.txt
if ! "$SQLCMD" $CONN -d ZooHotelDB -h-1 -W -Q "SET NOCOUNT ON; SELECT CASE WHEN OBJECT_ID(N'dbo.Roles', N'U') IS NULL THEN 1 ELSE 0 END" -o "$NI_OUT" 2>"$NI_ERR"; then
  echo "docker-db-init: ошибка запроса проверки dbo.Roles:" >&2
  cat "$NI_ERR" >&2 || true
  exit 2
fi
# sqlcmd может добавить пробелы/CR; для одной колонки берём последнюю непустую строку
NEEDS_INIT=$(tail -n1 "$NI_OUT" | tr -d '\r\n[:space:]')
if [ "$NEEDS_INIT" != "0" ] && [ "$NEEDS_INIT" != "1" ]; then
  echo "docker-db-init: не удалось разобрать результат проверки dbo.Roles (ожидалось 0 или 1, получено «$NEEDS_INIT»):" >&2
  od -c "$NI_OUT" >&2 || cat "$NI_OUT" >&2
  exit 2
fi

if [ "$NEEDS_INIT" = "1" ]; then
  echo "docker-db-init: первичная загрузка схемы и тестовых пользователей…"
  "$SQLCMD" $CONN -b -d ZooHotelDB -i /scripts/01_create_db.sql
  "$SQLCMD" $CONN -b -d ZooHotelDB -i /scripts/02_docker_seed_users.sql
else
  echo "docker-db-init: dbo.Roles уже существует — пропуск 01_create_db.sql и 02_docker_seed_users.sql (данные в томе сохранены)."
fi

"$SQLCMD" $CONN -d master -Q "IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = N'zoo_app') CREATE LOGIN zoo_app WITH PASSWORD = N'ZooHotel2026!', CHECK_POLICY = OFF"

"$SQLCMD" $CONN -d ZooHotelDB -Q "IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = N'zoo_app') CREATE USER zoo_app FOR LOGIN zoo_app"

"$SQLCMD" $CONN -d ZooHotelDB -Q "IF IS_ROLEMEMBER(N'db_datareader', N'zoo_app') = 0 ALTER ROLE db_datareader ADD MEMBER zoo_app"

"$SQLCMD" $CONN -d ZooHotelDB -Q "IF IS_ROLEMEMBER(N'db_datawriter', N'zoo_app') = 0 ALTER ROLE db_datawriter ADD MEMBER zoo_app"

echo "docker-db-init: применение идемпотентных миграций схемы (03_always_migrate.sql)…"
"$SQLCMD" $CONN -b -d ZooHotelDB -i /scripts/03_always_migrate.sql

echo "docker-db-init: готово."
