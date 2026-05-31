---- Создать логин для приложения
--CREATE LOGIN zoo_app WITH PASSWORD = 'ZooHotel2026!';
--CREATE USER zoo_app FOR LOGIN zoo_app;

---- Дать права на базу данных (когда создадите)
---- ALTER ROLE db_datareader ADD MEMBER zoo_app;
---- ALTER ROLE db_datawriter ADD MEMBER zoo_app;


USE ZooHotelDB;
GO

-- Создаём пользователя zoo_app в базе ZooHotelDB
CREATE USER zoo_app FOR LOGIN zoo_app;
GO

-- Теперь даём права
ALTER ROLE db_datareader ADD MEMBER zoo_app;
ALTER ROLE db_datawriter ADD MEMBER zoo_app;
GO

PRINT 'Пользователь zoo_app успешно создан в ZooHotelDB и получил права';
GO


USE ZooHotelDB;
GO

-- Проверить, существует ли пользователь
SELECT name FROM sys.database_principals WHERE name = 'zoo_app';
GO

-- Проверить, какие роли у пользователя
SELECT 
    u.name AS UserName,
    r.name AS RoleName
FROM sys.database_principals u
LEFT JOIN sys.database_role_members rm ON u.principal_id = rm.member_principal_id
LEFT JOIN sys.database_principals r ON rm.role_principal_id = r.principal_id
WHERE u.name = 'zoo_app';
GO


USE master;
GO

-- Проверим, существует ли логин
SELECT name FROM sys.sql_logins WHERE name = 'zoo_app';
GO

-- Если не существует, создаём
IF NOT EXISTS (SELECT 1 FROM sys.sql_logins WHERE name = 'zoo_app')
BEGIN
    CREATE LOGIN zoo_app WITH PASSWORD = 'ZooHotel2026!', CHECK_POLICY = OFF;
    PRINT 'Логин zoo_app создан';
END
GO

-- Даём права на подключение к серверу
GRANT CONNECT SQL TO zoo_app;
GO

USE ZooHotelDB;
GO

-- Проверим, существует ли пользователь в БД
IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = 'zoo_app')
BEGIN
    CREATE USER zoo_app FOR LOGIN zoo_app;
    PRINT 'Пользователь zoo_app создан в ZooHotelDB';
END
GO

-- Даём права на чтение и запись
ALTER ROLE db_datareader ADD MEMBER zoo_app;
ALTER ROLE db_datawriter ADD MEMBER zoo_app;
GO

-- Даём право на выполнение хранимых процедур (если нужны)
GRANT EXECUTE TO zoo_app;
GO

PRINT 'Права пользователя zoo_app настроены';
GO