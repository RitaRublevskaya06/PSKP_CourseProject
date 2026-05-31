/*
  Ручной запуск (не вызывается из Docker): синхронизация каталога номеров с эталоном из 01_create_db.sql.
  - Обновляет существующие строки по RoomNumber (цены, вместимость, назначение, размер, вид животного).
  - Вставляет номера, которых ещё нет в dbo.Rooms.
  Не удаляет лишние номера и не меняет RoomId у уже существующих строк (связи Bookings/Files остаются валидными).

  Перед запуском сделайте резервную копию БД.
*/
SET NOCOUNT ON;
USE ZooHotelDB;
GO

DECLARE @Catalog TABLE (
  RoomNumber NVARCHAR(20) NOT NULL PRIMARY KEY,
  RoomTypeId INT NOT NULL,
  MaxPets INT NOT NULL,
  PricePerNight DECIMAL(10, 2) NOT NULL,
  Purpose NVARCHAR(500) NULL,
  SizeCategory NVARCHAR(20) NOT NULL,
  AllowedPetTypeId INT NULL
);

INSERT INTO @Catalog (RoomNumber, RoomTypeId, MaxPets, PricePerNight, Purpose, SizeCategory, AllowedPetTypeId) VALUES
(N'101', 1, 2, 20.00, N'вольер на улице для собак', N'Large', 1),
(N'102', 1, 3, 20.00, N'клетка для хомяков', N'XSmall', 3),
(N'103', 1, 2, 20.00, N'комната для кошек', N'Medium', 2),
(N'104', 1, 2, 20.00, N'вольер на улице для собак', N'Large', 1),
(N'105', 1, 3, 20.00, N'просторная клетка для мелких попугаев', N'Small', 4),
(N'106', 1, 2, 50.00, N'клетка для попугаев средних размеров', N'Medium', 4),
(N'107', 1, 4, 20.00, N'вольер для кроликов карликовых размеров', N'Small', 5),
(N'108', 1, 2, 20.00, N'вольер для кроликов средних размеров', N'Medium', 5),
(N'109', 1, 3, 20.00, N'домик для мелких кошек или котят', N'Small', 2),
(N'110', 1, 2, 100.00, N'просторная комната для крупных кошек', N'Large', 2),
(N'111', 1, 3, 20.00, N'вольер для мелких пород собак', N'Small', 1),
(N'112', 1, 2, 50.00, N'вольер для средних собак', N'Medium', 1),
(N'113', 1, 1, 100.00, N'просторный вольер для крупных собак', N'Medium', 1),
(N'201', 2, 2, 50.00, N'комната для собак', N'Medium', 1),
(N'202', 2, 2, 50.00, N'комната для кошек', N'Medium', 2),
(N'203', 2, 2, 50.00, N'большая клетка для хомяков', N'Medium', 3),
(N'204', 2, 2, 50.00, N'улучшенная клетка с жердочками для попугаев', N'Medium', 4),
(N'205', 2, 2, 50.00, N'улучшенный вольер с домиком, тоннелями и сенником для кроликов', N'Medium', 5),
(N'301', 3, 2, 100.00, N'комната для кошек', N'Medium', 2),
(N'302', 3, 2, 100.00, N'просторная клетка для хомяков', N'Medium', 3),
(N'303', 3, 2, 100.00, N'улучшенная клетка с жердочками, качелями для попугаев', N'Medium', 4),
(N'304', 3, 2, 100.00, N'домик с мягкой подстилкой для кроликов', N'Medium', 5),
(N'305', 3, 2, 100.00, N'просторный вольер для собак', N'Medium', 1);

UPDATE r
SET
  r.RoomTypeId = c.RoomTypeId,
  r.MaxPets = c.MaxPets,
  r.PricePerNight = c.PricePerNight,
  r.IsActive = 1,
  r.Purpose = c.Purpose,
  r.SizeCategory = c.SizeCategory,
  r.AllowedPetTypeId = c.AllowedPetTypeId
FROM dbo.Rooms r
INNER JOIN @Catalog c ON c.RoomNumber = r.RoomNumber;

DECLARE @upd INT = @@ROWCOUNT;
PRINT N'Обновлено существующих номеров: ' + CAST(@upd AS NVARCHAR(20));

INSERT INTO dbo.Rooms (RoomNumber, RoomTypeId, MaxPets, PricePerNight, IsActive, Purpose, SizeCategory, AllowedPetTypeId)
SELECT c.RoomNumber, c.RoomTypeId, c.MaxPets, c.PricePerNight, 1, c.Purpose, c.SizeCategory, c.AllowedPetTypeId
FROM @Catalog c
WHERE NOT EXISTS (SELECT 1 FROM dbo.Rooms r WHERE r.RoomNumber = c.RoomNumber);

DECLARE @ins INT = @@ROWCOUNT;
PRINT N'Добавлено новых номеров: ' + CAST(@ins AS NVARCHAR(20));
GO
