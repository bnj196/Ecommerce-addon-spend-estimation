-- Preserve uniqueness for supplied values while allowing multiple missing values.
SET XACT_ABORT ON;
BEGIN TRANSACTION;
DECLARE @ddl nvarchar(max) = N'';
SELECT @ddl = @ddl + N'ALTER TABLE dbo.Customers DROP CONSTRAINT ' + QUOTENAME(k.name) + N';'
FROM sys.key_constraints k
WHERE k.parent_object_id = OBJECT_ID('dbo.Customers') AND k.type = 'UQ'
  AND INDEX_COL('dbo.Customers', k.unique_index_id, 1) IN ('ExternalCode','Email')
  AND INDEX_COL('dbo.Customers', k.unique_index_id, 2) IS NULL;
EXEC sp_executesql @ddl;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Customers') AND name='UX_Customers_Email')
    CREATE UNIQUE INDEX UX_Customers_Email ON dbo.Customers (Email) WHERE Email IS NOT NULL;
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.Customers') AND name='UX_Customers_ExternalCode')
    CREATE UNIQUE INDEX UX_Customers_ExternalCode ON dbo.Customers (ExternalCode) WHERE ExternalCode IS NOT NULL;
COMMIT TRANSACTION;
