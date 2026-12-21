/* ============================================================================
   NOELCRAFT AI — MIGRATION: AUTH (LOGIN/SESSION) & FORCE UPDATE (APP VERSIONS)
   Database: NoelCraftCrossSellDB (SQL Server / SSMS)
   File idempotent: Chạy nhiều lần không lỗi.
   ============================================================================ */
USE NoelCraftCrossSellDB;
GO

/* 1. BỔ SUNG CÁC CỘT ĐĂNG NHẬP VÀO BẢNG dbo.Customers */
IF COL_LENGTH('dbo.Customers', 'Username') IS NULL
    ALTER TABLE dbo.Customers ADD Username VARCHAR(60) NULL;
GO
IF COL_LENGTH('dbo.Customers', 'PasswordHash') IS NULL
    ALTER TABLE dbo.Customers ADD PasswordHash NVARCHAR(256) NULL;
GO
IF COL_LENGTH('dbo.Customers', 'Role') IS NULL
    ALTER TABLE dbo.Customers ADD Role VARCHAR(20) NOT NULL DEFAULT 'CUSTOMER';
GO
IF COL_LENGTH('dbo.Customers', 'IsActive') IS NULL
    ALTER TABLE dbo.Customers ADD IsActive BIT NOT NULL DEFAULT 1;
GO
IF COL_LENGTH('dbo.Customers', 'LastLoginAt') IS NULL
    ALTER TABLE dbo.Customers ADD LastLoginAt DATETIME2 NULL;
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_Customers_Username' AND object_id = OBJECT_ID('dbo.Customers'))
    CREATE UNIQUE INDEX UX_Customers_Username ON dbo.Customers (Username) WHERE Username IS NOT NULL;
GO

/* 2. BẢNG QUẢN LÝ PHIÊN ĐĂNG NHẬP (dbo.UserSessions) */
IF OBJECT_ID(N'dbo.UserSessions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserSessions (
        SessionToken    VARCHAR(128)  PRIMARY KEY,
        CustomerId      INT           NOT NULL,
        DeviceInfo      NVARCHAR(150) NULL,
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        ExpiresAt       DATETIME2     NOT NULL,
        IsRevoked       BIT           NOT NULL DEFAULT 0,
        CONSTRAINT FK_UserSessions_Customers FOREIGN KEY (CustomerId)
            REFERENCES dbo.Customers(CustomerId) ON DELETE CASCADE
    );
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_UserSessions_Customer')
    CREATE INDEX IX_UserSessions_Customer ON dbo.UserSessions (CustomerId, IsRevoked, ExpiresAt);
GO

/* 3. BẢNG QUẢN LÝ PHIÊN BẢN & FORCE UPDATE (dbo.AppVersions) */
IF OBJECT_ID(N'dbo.AppVersions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.AppVersions (
        AppVersionId        INT IDENTITY(1,1) PRIMARY KEY,
        Platform            VARCHAR(20)   NOT NULL UNIQUE
                            CHECK (Platform IN ('android', 'ios', 'web')),
        CurrentVersion      VARCHAR(20)   NOT NULL,
        CurrentBuildCode    INT           NOT NULL CHECK (CurrentBuildCode >= 1),
        MinRequiredVersion  VARCHAR(20)   NOT NULL,
        MinRequiredBuild    INT           NOT NULL CHECK (MinRequiredBuild >= 1),
        ForceUpdate         BIT           NOT NULL DEFAULT 0,
        IsMaintenance       BIT           NOT NULL DEFAULT 0,
        UpdateTitle         NVARCHAR(120) NOT NULL DEFAULT N'Đã có phiên bản mới!',
        UpdateMessage       NVARCHAR(500) NOT NULL DEFAULT N'Vui lòng cập nhật ứng dụng để sử dụng tính năng mới và ổn định nhất.',
        DownloadUrl         NVARCHAR(300) NOT NULL,
        UpdatedAt           DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
END
GO

/* 4. SEED CẤU HÌNH PHIÊN BẢN MẶC ĐỊNH */
MERGE dbo.AppVersions AS tgt
USING (VALUES
    ('android', '1.0.0', 1, '1.0.0', 1, 0, 0,
     N'Cập nhật NoelCraft AI 1.0.0',
     N'Vui lòng tải phiên bản mới nhất để đồng bộ API & mô hình Cross-Sell AI.',
     N'http://192.168.1.4:8000/NoelCraft-AI-Client.apk'),
    ('ios', '1.0.0', 1, '1.0.0', 1, 0, 0,
     N'Cập nhật NoelCraft AI 1.0.0',
     N'Đã có bản cập nhật mới cho iOS.',
     N'https://example.com/noelcraft-ios'),
    ('web', '1.0.0', 1, '1.0.0', 1, 0, 0,
     N'Phiên bản Web mới',
     N'Vui lòng tải lại trang để cập nhật phiên bản mới nhất.',
     N'http://192.168.1.4:5173')
) AS src (Platform, CurrentVersion, CurrentBuildCode, MinRequiredVersion, MinRequiredBuild, ForceUpdate, IsMaintenance, UpdateTitle, UpdateMessage, DownloadUrl)
ON tgt.Platform = src.Platform
WHEN NOT MATCHED THEN
    INSERT (Platform, CurrentVersion, CurrentBuildCode, MinRequiredVersion, MinRequiredBuild, ForceUpdate, IsMaintenance, UpdateTitle, UpdateMessage, DownloadUrl)
    VALUES (src.Platform, src.CurrentVersion, src.CurrentBuildCode, src.MinRequiredVersion, src.MinRequiredBuild, src.ForceUpdate, src.IsMaintenance, src.UpdateTitle, src.UpdateMessage, src.DownloadUrl);
GO

PRINT N'✅ Migration Auth (Login/Session) & Force Update (AppVersions) thành công!';
GO
