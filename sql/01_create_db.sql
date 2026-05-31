-- База может быть уже создана скриптом docker-db-init; повторный CREATE ломает sqlcmd.
IF DB_ID(N'ZooHotelDB') IS NULL
BEGIN
    CREATE DATABASE ZooHotelDB;
END
GO

USE ZooHotelDB;
GO

-- 1. Роли
CREATE TABLE Roles (
    RoleId INT PRIMARY KEY,
    RoleName NVARCHAR(50) NOT NULL,
    Description NVARCHAR(255) NULL,
    ParentRoleId INT NULL
);
GO

-- 2. Пользователи
CREATE TABLE Users (
    UserId INT IDENTITY(1,1) PRIMARY KEY,
    Email NVARCHAR(255) NOT NULL UNIQUE,
    PasswordHash NVARCHAR(255) NOT NULL,
    FullName NVARCHAR(255) NOT NULL,
    Phone NVARCHAR(20) NULL,
    RoleId INT NOT NULL FOREIGN KEY REFERENCES Roles(RoleId),
    LoyaltyPoints INT DEFAULT 0,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME DEFAULT GETDATE()
);
GO

-- 3. Типы животных
CREATE TABLE PetTypes (
    PetTypeId INT IDENTITY(1,1) PRIMARY KEY,
    TypeName NVARCHAR(50) NOT NULL,
    Description NVARCHAR(255) NULL
);
GO

-- 4. Питомцы
CREATE TABLE Pets (
    PetId INT IDENTITY(1,1) PRIMARY KEY,
    OwnerId INT NOT NULL FOREIGN KEY REFERENCES Users(UserId),
    PetName NVARCHAR(100) NOT NULL,
    PetTypeId INT NOT NULL FOREIGN KEY REFERENCES PetTypes(PetTypeId),
    Breed NVARCHAR(100) NULL,
    BirthDate DATE NULL,
    Weight DECIMAL(9,3) NULL,
    SizeCategory NVARCHAR(20) NULL,
    SpecialNeeds NVARCHAR(MAX) NULL,
    FeedingSchedule NVARCHAR(500) NULL,
    WeightMeasuredAt DATE NULL
);
GO

-- 5. Типы номеров
CREATE TABLE RoomTypes (
    RoomTypeId INT IDENTITY(1,1) PRIMARY KEY,
    TypeName NVARCHAR(50) NOT NULL,
    BasePrice DECIMAL(10,2) NOT NULL
);
GO

-- 6. Номера
CREATE TABLE Rooms (
    RoomId INT IDENTITY(1,1) PRIMARY KEY,
    RoomNumber NVARCHAR(20) NOT NULL UNIQUE,
    RoomTypeId INT NOT NULL FOREIGN KEY REFERENCES RoomTypes(RoomTypeId),
    MaxPets INT NOT NULL,
    PricePerNight DECIMAL(10,2) NOT NULL,
    IsActive BIT DEFAULT 1,
    Purpose NVARCHAR(500) NULL,
    SizeCategory NVARCHAR(20) NOT NULL CONSTRAINT DF_Rooms_SizeCategory DEFAULT N'Medium',
    AllowedPetTypeId INT NULL FOREIGN KEY REFERENCES PetTypes(PetTypeId)
);
GO

-- 7. Статусы бронирований
CREATE TABLE BookingStatuses (
    StatusId INT PRIMARY KEY,
    StatusName NVARCHAR(50) NOT NULL,
    Description NVARCHAR(255) NULL
);
GO

-- 8. Бронирования
CREATE TABLE Bookings (
    BookingId INT IDENTITY(1,1) PRIMARY KEY,
    BookingNumber NVARCHAR(50) NOT NULL UNIQUE,
    ClientId INT NOT NULL FOREIGN KEY REFERENCES Users(UserId),
    ConfirmedBy INT NULL FOREIGN KEY REFERENCES Users(UserId),
    PetId INT NOT NULL FOREIGN KEY REFERENCES Pets(PetId),
    RoomId INT NOT NULL FOREIGN KEY REFERENCES Rooms(RoomId),
    CheckInDate DATE NOT NULL,
    CheckOutDate DATE NOT NULL,
    StatusId INT NOT NULL FOREIGN KEY REFERENCES BookingStatuses(StatusId),
    TotalPrice DECIMAL(10,2) NULL,
    LoyaltyPointsUsed INT DEFAULT 0,
    SpecialRequests NVARCHAR(MAX) NULL,
    ActualCheckInAt DATETIME NULL,
    ActualCheckOutAt DATETIME NULL,
    IsPaid BIT NOT NULL DEFAULT 0,
    VaccinationDocsAcknowledged BIT NOT NULL CONSTRAINT DF_Bookings_VaccinationDocsAck DEFAULT 0,
    CreatedAt DATETIME DEFAULT GETDATE()
);
GO

-- 9. Услуги (полная схема — объединено с миграциями из бывш. 02_commutatus.sql)
CREATE TABLE Services (
    ServiceId INT IDENTITY(1,1) PRIMARY KEY,
    ServiceName NVARCHAR(100) NOT NULL,
    Description NVARCHAR(MAX) NULL,
    Price DECIMAL(10,2) NOT NULL,
    IsActive BIT DEFAULT 1,
    DescriptionFull NVARCHAR(MAX) NULL,
    DurationMinutes INT NULL,
    IsPopular BIT NOT NULL DEFAULT 0,
    SortOrder INT NOT NULL DEFAULT 0,
    IsBookingExtra BIT NOT NULL DEFAULT 0
);
GO

-- 10. Услуги в бронировании
CREATE TABLE BookingServices (
    BookingServiceId INT IDENTITY(1,1) PRIMARY KEY,
    BookingId INT NOT NULL FOREIGN KEY REFERENCES Bookings(BookingId),
    ServiceId INT NOT NULL FOREIGN KEY REFERENCES Services(ServiceId),
    Quantity INT NOT NULL DEFAULT 1,
    PriceAtBooking DECIMAL(10,2) NOT NULL
);
GO

-- 11. Отзывы
CREATE TABLE Reviews (
    ReviewId INT IDENTITY(1,1) PRIMARY KEY,
    BookingId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES Bookings(BookingId),
    Rating INT NOT NULL CHECK (Rating BETWEEN 1 AND 5),
    Comment NVARCHAR(MAX) NULL,
    CreatedAt DATETIME DEFAULT GETDATE(),
    AdminReply NVARCHAR(MAX) NULL,
    IsHidden BIT NOT NULL DEFAULT 0,
    ModerationNote NVARCHAR(300) NULL,
    ModerationTag NVARCHAR(40) NULL
);
GO

-- 12. Камеры
CREATE TABLE Cameras (
    CameraId INT IDENTITY(1,1) PRIMARY KEY,
    RoomId INT NOT NULL UNIQUE FOREIGN KEY REFERENCES Rooms(RoomId),
    CameraName NVARCHAR(100) NOT NULL,
    StreamUrl NVARCHAR(500) NULL,
    IsActive BIT DEFAULT 1
);
GO

-- 13. Неудовлетворенные запросы (статистика спроса)
CREATE TABLE UnfulfilledRequests (
    RequestId INT IDENTITY(1,1) PRIMARY KEY,
    UserEmail NVARCHAR(255) NULL,
    PetTypeId INT NOT NULL FOREIGN KEY REFERENCES PetTypes(PetTypeId),
    DesiredCheckInDate DATE NOT NULL,
    DesiredCheckOutDate DATE NOT NULL,
    Notes NVARCHAR(MAX) NULL,
    SizeCategory NVARCHAR(20) NULL,
    BreedLabel NVARCHAR(200) NULL,
    WeightKg DECIMAL(9,3) NULL,
    LostRevenueEstimate DECIMAL(10,2) NULL,
    CreatedAt DATETIME DEFAULT GETDATE()
);
GO

-- 14. Записи об уходе
CREATE TABLE CareRecords (
    CareRecordId INT IDENTITY(1,1) PRIMARY KEY,
    BookingId INT NOT NULL FOREIGN KEY REFERENCES Bookings(BookingId),
    EmployeeId INT NOT NULL FOREIGN KEY REFERENCES Users(UserId),
    PetId INT NOT NULL FOREIGN KEY REFERENCES Pets(PetId),
    CareType NVARCHAR(20) NOT NULL CHECK (CareType IN ('Feeding', 'Walking', 'Medication')),
    CareDateTime DATETIME NOT NULL,
    Notes NVARCHAR(MAX) NULL
);
GO




-- 15. Files (Файлы; SortOrder, CHECK EntityType — из бывш. 02_commutatus.sql)
CREATE TABLE Files (
    FileId INT IDENTITY(1,1) PRIMARY KEY,
    EntityType NVARCHAR(50) NOT NULL,
    EntityId INT NOT NULL,
    FileName NVARCHAR(255) NOT NULL,
    FilePath NVARCHAR(500) NOT NULL,
    FileSize INT NULL,
    MimeType NVARCHAR(100) NULL,
    IsMain BIT DEFAULT 0,
    CreatedAt DATETIME DEFAULT GETDATE(),
    DeletedAt DATETIME NULL,
    SortOrder INT NOT NULL DEFAULT 0,
    CONSTRAINT CK_Files_EntityType_Allowed CHECK (EntityType IN (N'User', N'Pet', N'Service', N'Room'))
);



-- 16. Breeds (Породы животных)
CREATE TABLE Breeds (
    BreedId INT IDENTITY(1,1) PRIMARY KEY,
    PetTypeId INT NOT NULL FOREIGN KEY REFERENCES PetTypes(PetTypeId),
    BreedName NVARCHAR(100) NOT NULL,
    IsActive BIT DEFAULT 1,
    CreatedAt DATETIME DEFAULT GETDATE(),
    CONSTRAINT UQ_Breed_PetType UNIQUE(PetTypeId, BreedName)  -- одна порода не может повторяться в одном виде
);

-- Добавляем поле BreedId в Pets
ALTER TABLE Pets ADD BreedId INT NULL;
ALTER TABLE Pets ADD CONSTRAINT FK_Pets_Breeds FOREIGN KEY (BreedId) REFERENCES Breeds(BreedId);

-- Старое поле Breed можно оставить как запасное, но лучше удалить
-- ALTER TABLE Pets DROP COLUMN Breed;
GO


-- Индексы для производительности
CREATE INDEX IX_Bookings_Dates ON Bookings(CheckInDate, CheckOutDate);
CREATE INDEX IX_Bookings_Status ON Bookings(StatusId);
CREATE INDEX IX_Bookings_Client ON Bookings(ClientId);
CREATE INDEX IX_Users_Role ON Users(RoleId);
CREATE INDEX IX_Users_Email ON Users(Email);
CREATE INDEX IX_Pets_Owner ON Pets(OwnerId);
CREATE INDEX IX_CareRecords_Booking ON CareRecords(BookingId);
CREATE INDEX IX_CareRecords_Date ON CareRecords(CareDateTime);
CREATE INDEX IX_Breeds_PetType ON Breeds(PetTypeId);
CREATE INDEX IX_Files_Entity_Main_Active ON dbo.Files (EntityType, EntityId, IsMain, DeletedAt, SortOrder, CreatedAt);
CREATE UNIQUE INDEX UX_Files_OneMainPerEntity_Active ON dbo.Files (EntityType, EntityId) WHERE IsMain = 1 AND DeletedAt IS NULL;
CREATE INDEX IX_Files_Entity ON dbo.Files (EntityType, EntityId);

GO

-- ============================================
-- ВСТАВКА НАЧАЛЬНЫХ ДАННЫХ
-- ============================================

-- Роли (с иерархией)
INSERT INTO Roles VALUES (1, N'Guest', N'Гость, только просмотр', NULL);
INSERT INTO Roles VALUES (2, N'Client', N'Клиент, может бронировать', NULL);
INSERT INTO Roles VALUES (3, N'Employee', N'Сотрудник, обслуживает питомцев', 2);
INSERT INTO Roles VALUES (4, N'Admin', N'Администратор, полный доступ', 3);
GO

-- Статусы бронирований
INSERT INTO BookingStatuses VALUES (1, N'Pending', N'Ожидает подтверждения');
INSERT INTO BookingStatuses VALUES (2, N'Confirmed', N'Подтверждено');
INSERT INTO BookingStatuses VALUES (3, N'Cancelled', N'Отменено');
INSERT INTO BookingStatuses VALUES (4, N'Completed', N'Завершено');
GO

-- Типы животных
INSERT INTO PetTypes (TypeName) VALUES (N'Собака');
INSERT INTO PetTypes (TypeName) VALUES (N'Кошка');
INSERT INTO PetTypes (TypeName) VALUES (N'Хомяк');
INSERT INTO PetTypes (TypeName) VALUES (N'Попугай');
INSERT INTO PetTypes (TypeName) VALUES (N'Кролик');
GO


-- Типы номеров
INSERT INTO RoomTypes (TypeName, BasePrice) VALUES (N'Стандарт', 50.00);
INSERT INTO RoomTypes (TypeName, BasePrice) VALUES (N'Люкс', 100.00);
INSERT INTO RoomTypes (TypeName, BasePrice) VALUES (N'VIP', 150.00);
GO

-- Каталог номеров (AllowedPetTypeId: 1 Собака, 2 Кошка, 3 Хомяк, 4 Попугай, 5 Кролик; цены в BYN как в вашем стенде)
INSERT INTO Rooms (RoomNumber, RoomTypeId, MaxPets, PricePerNight, IsActive, Purpose, SizeCategory, AllowedPetTypeId) VALUES
(N'101', 1, 2, 20.00, 1, N'вольер на улице для собак', N'Large', 1),
(N'102', 1, 3, 20.00, 1, N'клетка для хомяков', N'XSmall', 3),
(N'103', 1, 2, 20.00, 1, N'комната для кошек', N'Medium', 2),
(N'104', 1, 2, 20.00, 1, N'вольер на улице для собак', N'Large', 1),
(N'105', 1, 3, 20.00, 1, N'просторная клетка для мелких попугаев', N'Small', 4),
(N'106', 1, 2, 50.00, 1, N'клетка для попугаев средних размеров', N'Medium', 4),
(N'107', 1, 4, 20.00, 1, N'вольер для кроликов карликовых размеров', N'Small', 5),
(N'108', 1, 2, 20.00, 1, N'вольер для кроликов средних размеров', N'Medium', 5),
(N'109', 1, 3, 20.00, 1, N'домик для мелких кошек или котят', N'Small', 2),
(N'110', 1, 2, 100.00, 1, N'просторная комната для крупных кошек', N'Large', 2),
(N'111', 1, 3, 20.00, 1, N'вольер для мелких пород собак', N'Small', 1),
(N'112', 1, 2, 50.00, 1, N'вольер для средних собак', N'Medium', 1),
(N'113', 1, 1, 100.00, 1, N'просторный вольер для крупных собак', N'Medium', 1),
(N'201', 2, 2, 50.00, 1, N'комната для собак', N'Medium', 1),
(N'202', 2, 2, 50.00, 1, N'комната для кошек', N'Medium', 2),
(N'203', 2, 2, 50.00, 1, N'большая клетка для хомяков', N'Medium', 3),
(N'204', 2, 2, 50.00, 1, N'улучшенная клетка с жердочками для попугаев', N'Medium', 4),
(N'205', 2, 2, 50.00, 1, N'улучшенный вольер с домиком, тоннелями и сенником для кроликов', N'Medium', 5),
(N'301', 3, 2, 100.00, 1, N'комната для кошек', N'Medium', 2),
(N'302', 3, 2, 100.00, 1, N'просторная клетка для хомяков', N'Medium', 3),
(N'303', 3, 2, 100.00, 1, N'улучшенная клетка с жердочками, качелями для попугаев', N'Medium', 4),
(N'304', 3, 2, 100.00, 1, N'домик с мягкой подстилкой для кроликов', N'Medium', 5),
(N'305', 3, 2, 100.00, 1, N'просторный вольер для собак', N'Medium', 1);
GO

----Породы животных
-- Собаки (PetTypeId = 1)
INSERT INTO Breeds (PetTypeId, BreedName) VALUES
(1, N'Лабрадор'),
(1, N'Немецкая овчарка'),
(1, N'Золотистый ретривер'),
(1, N'Французский бульдог'),
(1, N'Бигль'),
(1, N'Пудель'),
(1, N'Ротвейлер'),
(1, N'Джек-рассел-терьер'),
(1, N'Сибирский хаски'),
(1, N'Мопс'),
(1, N'Корги'),
(1, N'Доберман'),
(1, N'Чау-чау'),
(1, N'Шпиц'),
(1, N'Той-терьер'),
(1, N'Боксер'),
(1, N'Бульдог'),
(1, N'Овчарка восточноевропейская'),
(1, N'Дог'),
(1, N'Чихуахуа');

-- Кошки (PetTypeId = 2)
INSERT INTO Breeds (PetTypeId, BreedName) VALUES
(2, N'Британская короткошёрстная'),
(2, N'Шотландская вислоухая'),
(2, N'Мейн-кун'),
(2, N'Сиамская'),
(2, N'Персидская'),
(2, N'Сфинкс'),
(2, N'Русская голубая'),
(2, N'Бенгальская'),
(2, N'Абиссинская'),
(2, N'Бурманская'),
(2, N'Рэгдолл'),
(2, N'Турецкий ван'),
(2, N'Невская маскарадная'),
(2, N'Канадский сфинкс'),
(2, N'Девон-рекс'),
(2, N'Корниш-рекс'),
(2, N'Оцикет'),
(2, N'Сококе'),
(2, N'Тойгер'),
(2, N'Японский бобтейл');

-- Хомяки (PetTypeId = 3)
INSERT INTO Breeds (PetTypeId, BreedName) VALUES
(3, N'Сирийский'),
(3, N'Джунгарский'),
(3, N'Кэмпбелла'),
(3, N'Роборовского'),
(3, N'Китайский');

-- Попугаи (PetTypeId = 4)
INSERT INTO Breeds (PetTypeId, BreedName) VALUES
(4, N'Волнистый'),
(4, N'Корелла'),
(4, N'Жако'),
(4, N'Арарауна'),
(4, N'Неразлучник'),
(4, N'Какаду'),
(4, N'Амазон');

-- Кролики (PetTypeId = 5)
INSERT INTO Breeds (PetTypeId, BreedName) VALUES
(5, N'Карликовый'),
(5, N'Вислоухий'),
(5, N'Голландский'),
(5, N'Ангорский'),
(5, N'Фландр');
GO

-- Вставляем расширенные данные
INSERT INTO Services (ServiceName, Description, DescriptionFull, Price, DurationMinutes, IsPopular, IsActive) VALUES
(N'Выгул', N'Прогулка с питомцем 30 минут', N'Профессиональная прогулка с питомцем в специально оборудованной зоне. Включает активные игры и социализацию с другими животными.', 10.00, 30, 1, 1),
(N'Груминг', N'Купание и расчесывание', N'Полный комплекс ухода: мытье специальными шампунями, вычесывание, стрижка когтей, чистка ушей.', 25.00, 60, 1, 1),
(N'Кормление', N'Специальное кормление по расписанию', N'Кормление согласно вашему расписанию и диете. Используем корма премиум-класса.', 5.00, 15, 1, 1),
(N'Прием лекарств', N'Дача лекарств по расписанию', N'Контролируемый прием назначенных ветеринаром лекарств, ведение журнала.', 8.00, 10, 0, 1),
(N'Фотоотчет', N'Ежедневное фото питомца', N'Каждый день вы получаете фотографию вашего питомца в мессенджере или на email.', 15.00, 5, 1, 1),
(N'Ветеринарный осмотр', N'Профилактический осмотр', N'Ежедневный осмотр ветеринаром, измерение температуры, веса.', 12.00, 15, 0, 1),
(N'Тренировка', N'Индивидуальные занятия', N'Занятия с кинологом: выполнение команд, коррекция поведения.', 20.00, 45, 0, 1),
(N'Проживание в VIP', N'VIP-номер с видеонаблюдением', N'Просторный вольер, отдельная зона для сна и игр, круглосуточная видеотрансляция.', 150.00, 0, 1, 1),
(N'Оставить на час', N'Кратковременное размещение питомца от 1 часа', N'Услуга кратковременного размещения питомца в гостинице. Минимальное время — 1 час (60 минут).', 12.00, 60, 0, 1),
(N'Купить у нас: корм', N'Корм для питомца', N'Можно приобрести корм прямо в гостинице по вашему типу питания.', 6.00, 0, 0, 1),
(N'Купить у нас: наполнитель', N'Наполнитель для лотка', N'Предоставляем наполнитель для кошек и мелких животных.', 5.00, 0, 0, 1),
(N'Купить у нас: миска, совок, лоток', N'Базовый набор аксессуаров', N'Новый комплект: миска, совок и лоток при необходимости.', 10.00, 0, 0, 1),
(N'Купить у нас: игрушки, лежанка, домик, когтеточки', N'Дополнительные аксессуары', N'Можно докупить игрушки, лежанку, домик и когтеточку.', 14.00, 0, 0, 1);

UPDATE dbo.Services SET SortOrder = 50 WHERE ServiceName = N'Оставить на час';

-- Дополнительные услуги к брони (чекбоксы на форме бронирования клиента)
UPDATE Services SET IsBookingExtra = 1
WHERE ServiceName IN (
  N'Груминг', N'Прием лекарств', N'Ветеринарный осмотр', N'Тренировка',
  N'Купить у нас: корм', N'Купить у нас: наполнитель', N'Купить у нас: миска, совок, лоток',
  N'Купить у нас: игрушки, лежанка, домик, когтеточки'
);

UPDATE dbo.Services SET IsBookingExtra = 0 WHERE ServiceName = N'Выгул';
UPDATE dbo.Services SET IsBookingExtra = 0 WHERE ServiceName = N'Фотоотчет';
GO

-- --- Из бывш. 02_commutatus.sql: Files CHECK, индексы, фото услуг/номеров, доп. типы номеров, Discounts, AllowedPetTypeId

IF OBJECT_ID('dbo.Discounts', 'U') IS NOT NULL
  DROP TABLE dbo.Discounts;
GO

UPDATE dbo.Files
SET EntityType = N'User'
WHERE UPPER(LTRIM(RTRIM(EntityType))) = N'USER';

UPDATE dbo.Files
SET EntityType = N'Pet'
WHERE UPPER(LTRIM(RTRIM(EntityType))) = N'PET';

UPDATE dbo.Files
SET EntityType = N'Service'
WHERE UPPER(LTRIM(RTRIM(EntityType))) = N'SERVICE';

UPDATE dbo.Files
SET EntityType = N'Room'
WHERE UPPER(LTRIM(RTRIM(EntityType))) = N'ROOM';
GO

DELETE FROM dbo.Files WHERE EntityType = N'Service';
DELETE FROM dbo.Files WHERE EntityType = N'Room';
GO

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'walking.jpg', N'/api/uploads/services/walking.jpg', N'image/jpeg', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Выгул';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'grooming.jpg', N'/api/uploads/services/grooming.jpg', N'image/jpeg', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Груминг';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'feeding.webp', N'/api/uploads/services/feeding.webp', N'image/webp', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Кормление';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'medication.png', N'/api/uploads/services/medication.png', N'image/png', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Прием лекарств';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'photoreport.jpg', N'/api/uploads/services/photoreport.jpg', N'image/jpeg', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Фотоотчет';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'vet-check.webp', N'/api/uploads/services/vet-check.webp', N'image/webp', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Ветеринарный осмотр';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'training.jpg', N'/api/uploads/services/training.jpg', N'image/jpeg', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Тренировка';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'vip-room.webp', N'/api/uploads/services/vip-room.webp', N'image/webp', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Проживание в VIP';

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Service', s.ServiceId, N'hourly-stay.jpg', N'/api/uploads/services/hourly-stay.jpg', N'image/jpeg', 1, 0 FROM dbo.Services s WHERE s.ServiceName = N'Оставить на час';
GO

INSERT INTO dbo.Files (EntityType, EntityId, FileName, FilePath, MimeType, IsMain, SortOrder)
SELECT N'Room', r.RoomId, v.FileName, v.FilePath, v.MimeType, 1, 0
FROM (VALUES
  (N'101', N'room101_main.jpg', N'/api/uploads/rooms/room101_main.jpg', N'image/jpeg'),
  (N'102', N'room102_main.jpg', N'/api/uploads/rooms/room102_main.jpg', N'image/jpeg'),
  (N'103', N'room103_main.jpg', N'/api/uploads/rooms/room103_main.jpg', N'image/jpeg'),
  (N'104', N'room104_main.jpg', N'/api/uploads/rooms/room104_main.jpg', N'image/jpeg'),
  (N'105', N'room105_main.jpg', N'/api/uploads/rooms/room105_main.jpg', N'image/jpeg'),
  (N'106', N'room106_main.jpg', N'/api/uploads/rooms/room106_main.jpg', N'image/jpeg'),
  (N'107', N'room107_main.jpg', N'/api/uploads/rooms/room107_main.jpg', N'image/jpeg'),
  (N'108', N'room108_main.jpg', N'/api/uploads/rooms/room108_main.jpg', N'image/jpeg'),
  (N'109', N'room109_main.jpg', N'/api/uploads/rooms/room109_main.jpg', N'image/jpeg'),
  (N'110', N'room110_main.jpg', N'/api/uploads/rooms/room110_main.jpg', N'image/jpeg'),
  (N'111', N'room111_main.jpg', N'/api/uploads/rooms/room111_main.jpg', N'image/jpeg'),
  (N'112', N'room112_main.jpg', N'/api/uploads/rooms/room112_main.jpg', N'image/jpeg'),
  (N'113', N'room113_main.jpg', N'/api/uploads/rooms/room113_main.jpg', N'image/jpeg'),
  (N'201', N'room201_main.jpg', N'/api/uploads/rooms/room201_main.jpg', N'image/jpeg'),
  (N'202', N'room202_main.jpg', N'/api/uploads/rooms/room202_main.jpg', N'image/jpeg'),
  (N'203', N'room203_main.jpg', N'/api/uploads/rooms/room203_main.jpg', N'image/jpeg'),
  (N'204', N'room204_main.jpg', N'/api/uploads/rooms/room204_main.jpg', N'image/jpeg'),
  (N'205', N'room205_main.jpg', N'/api/uploads/rooms/room205_main.jpg', N'image/jpeg'),
  (N'301', N'room301_main.webp', N'/api/uploads/rooms/room301_main.webp', N'image/webp'),
  (N'302', N'room302_main.jpg', N'/api/uploads/rooms/room302_main.jpg', N'image/jpeg'),
  (N'303', N'room303_main.jpg', N'/api/uploads/rooms/room303_main.jpg', N'image/jpeg'),
  (N'304', N'room304_main.jpg', N'/api/uploads/rooms/room304_main.jpg', N'image/jpeg'),
  (N'305', N'room305_main.jpg', N'/api/uploads/rooms/room305_main.jpg', N'image/jpeg')
) AS v(RoomNumber, FileName, FilePath, MimeType)
INNER JOIN dbo.Rooms r ON r.RoomNumber = v.RoomNumber;
GO

UPDATE dbo.Files
SET FilePath = REPLACE(FilePath, N'/uploads/', N'/api/uploads/')
WHERE DeletedAt IS NULL AND FilePath LIKE N'/uploads/%';
GO

-- Создание пользователя zoo_app — выполняется в docker-db-init.sh (логин на уровне сервера)

---- Тестовый администратор (пароль: Admin123! - потом замените на реальный хеш)
---- Временно создаём с простым паролем, потом обновите через приложение
--INSERT INTO Users (Email, PasswordHash, FullName, RoleId, IsActive)
--VALUES ('admin@zoohotel.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cZqHX3jzJQq4Q5X5X5X5X5X5X5', 'Администратор', 4, 1);
--GO

---- Тестовый сотрудник
--INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive)
--VALUES ('employee@zoohotel.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cZqHX3jzJQq4Q5X5X5X5X5X5X5', 'Иван Петров', '+375291234567', 3, 1);
--GO

---- Тестовый клиент
--INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive)
--VALUES ('client@test.com', '$2a$10$N9qo8uLOickgx2ZMRZoMy.Mr/.cZqHX3jzJQq4Q5X5X5X5X5X5X5', 'Анна Сидорова', '+375293334455', 2, 1);
--GO

--PRINT 'База данных ZooHotelDB успешно создана!';
--GO

USE ZooHotelDB;
GO

-- Удаляем тестовых пользователей, если есть (полный список — см. документацию)
DELETE FROM Users WHERE Email IN (
  'admin@zoohotel.com',
  'employee@zoohotel.com',
  'employee2@zoohotel.com',
  'client@test.com',
  'client2@test.com',
  'client3@test.com'
);
GO

-- Тестовые пользователи (веб-вход). Пароли в открытом виде — только для стенда.
-- admin@zoohotel.com / Admin123!
-- employee@zoohotel.com / Employee456!
-- employee2@zoohotel.com / Empl2456!
-- client@test.com / Client789!
-- client2@test.com / Client2789!
-- client3@test.com / Client3789!
INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('admin@zoohotel.com', '$2b$10$eeYzkPievYwC45rfIUB6cuMMgaYsMJfQsD.qFG9M3c3yMdBeOxTEO', N'Администратор', NULL, 4, 1, 0);

INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('employee@zoohotel.com', '$2b$10$82GI8PX5S/wWao186cTV6.ZAE4HZwqKvB.VJikk/TIpqYmJvSMh3W', N'Иван Петров', '+375291234567', 3, 1, 0);

INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('employee2@zoohotel.com', '$2b$10$kv.OFvz/JPba7OF2r2CnWecz5v9DOdWJRT5rKX6Bla556FN.GxENq', N'Мария Козлова', '+375291112233', 3, 1, 0);

INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('client@test.com', '$2b$10$A0HUfaRasSLGTbF7Wo0tY.RflaRoDgJaFY/ucd9sWauAbYMhL6Nfu', N'Анна Сидорова', '+375293334455', 2, 1, 0);

INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('client2@test.com', '$2b$10$q3YamUGqOzBvitldKQFXJuJ6LrPoDIC0GpXxFrO.i4GCcHjRT1pnW', N'Олег Смирнов', '+375294445566', 2, 1, 0);

INSERT INTO Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES 
    ('client3@test.com', '$2b$10$FewBUmarg4emmXwE5qv3ReFHrKR5.dAYFGvJUajXFpdptEAzk5DNm', N'Елена Орлова', '+375295556677', 2, 1, 0);
GO

