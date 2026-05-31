USE ZooHotelDB;
GO

IF EXISTS (
  SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = N'dbo' AND TABLE_NAME = N'Pets' AND COLUMN_NAME = N'Weight'
    AND NUMERIC_SCALE IS NOT NULL AND NUMERIC_SCALE < 3
)
BEGIN
  ALTER TABLE dbo.Pets ALTER COLUMN Weight DECIMAL(9,3) NULL;
END
GO

IF COL_LENGTH(N'dbo.UnfulfilledRequests', N'SizeCategory') IS NULL
  ALTER TABLE dbo.UnfulfilledRequests ADD SizeCategory NVARCHAR(20) NULL;
IF COL_LENGTH(N'dbo.UnfulfilledRequests', N'BreedLabel') IS NULL
  ALTER TABLE dbo.UnfulfilledRequests ADD BreedLabel NVARCHAR(200) NULL;
IF COL_LENGTH(N'dbo.UnfulfilledRequests', N'WeightKg') IS NULL
  ALTER TABLE dbo.UnfulfilledRequests ADD WeightKg DECIMAL(9,3) NULL;
IF COL_LENGTH(N'dbo.UnfulfilledRequests', N'LostRevenueEstimate') IS NULL
  ALTER TABLE dbo.UnfulfilledRequests ADD LostRevenueEstimate DECIMAL(10,2) NULL;
GO
