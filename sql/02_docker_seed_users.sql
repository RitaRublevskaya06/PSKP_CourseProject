/* Повторная заливка тестовых пользователей (Docker init).
   Пароли: Admin123!, Employee456!, Empl2456!, Client789!, Client2789!, Client3789!
*/
SET NOCOUNT ON;

IF OBJECT_ID(N'dbo.Users', N'U') IS NULL OR OBJECT_ID(N'dbo.Roles', N'U') IS NULL
BEGIN
    RETURN;
END;

DELETE FROM dbo.Users
WHERE Email IN (
    N'admin@zoohotel.com',
    N'employee@zoohotel.com',
    N'employee2@zoohotel.com',
    N'client@test.com',
    N'client2@test.com',
    N'client3@test.com'
);

INSERT INTO dbo.Users (Email, PasswordHash, FullName, Phone, RoleId, IsActive, LoyaltyPoints)
VALUES
    (N'admin@zoohotel.com', N'$2b$10$eeYzkPievYwC45rfIUB6cuMMgaYsMJfQsD.qFG9M3c3yMdBeOxTEO', N'Администратор', NULL, 4, 1, 0),
    (N'employee@zoohotel.com', N'$2b$10$82GI8PX5S/wWao186cTV6.ZAE4HZwqKvB.VJikk/TIpqYmJvSMh3W', N'Иван Петров', N'+375291234567', 3, 1, 0),
    (N'employee2@zoohotel.com', N'$2b$10$kv.OFvz/JPba7OF2r2CnWecz5v9DOdWJRT5rKX6Bla556FN.GxENq', N'Мария Козлова', N'+375291112233', 3, 1, 0),
    (N'client@test.com', N'$2b$10$A0HUfaRasSLGTbF7Wo0tY.RflaRoDgJaFY/ucd9sWauAbYMhL6Nfu', N'Анна Сидорова', N'+375293334455', 2, 1, 0),
    (N'client2@test.com', N'$2b$10$q3YamUGqOzBvitldKQFXJuJ6LrPoDIC0GpXxFrO.i4GCcHjRT1pnW', N'Олег Смирнов', N'+375294445566', 2, 1, 0),
    (N'client3@test.com', N'$2b$10$FewBUmarg4emmXwE5qv3ReFHrKR5.dAYFGvJUajXFpdptEAzk5DNm', N'Елена Орлова', N'+375295556677', 2, 1, 0);
