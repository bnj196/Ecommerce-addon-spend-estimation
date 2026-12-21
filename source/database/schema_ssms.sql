/* ============================================================================
   NOELCRAFT AI — DATABASE SCHEMA (MICROSOFT SQL SERVER / SSMS)
   Đề tài ML16: Ước lượng mức chi tiêu Add-on bằng Tobit & Two-Part Model
                và Hệ thống Cross-Selling theo Ngữ cảnh (Online Retail II)
   Hướng dẫn: Mở file này trong SQL Server Management Studio (SSMS) và nhấn F5.
   ============================================================================ */

-- 1. TẠO DATABASE
IF DB_ID(N'NoelCraftCrossSellDB') IS NULL
BEGIN
    CREATE DATABASE NoelCraftCrossSellDB;
END
GO

USE NoelCraftCrossSellDB;
GO

/* ============================================================================
   PHẦN A: CÁC BẢNG NGHIỆP VỤ E-COMMERCE (OLTP)
   ============================================================================ */

-- A1. Danh mục sản phẩm (5 nhóm chính + 1 nhóm ADD_ON)
IF OBJECT_ID(N'dbo.Categories', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Categories (
        CategoryId      INT IDENTITY(1,1) PRIMARY KEY,
        CategoryCode    VARCHAR(30)   NOT NULL UNIQUE,   -- GIFT_DECOR, KITCHEN_HOME, CHRISTMAS, STATIONERY_CRAFT, OTHER, ADD_ON
        CategoryNameVi  NVARCHAR(100) NOT NULL,
        CategoryNameEn  NVARCHAR(100) NOT NULL,
        IsAddonCategory BIT           NOT NULL DEFAULT 0,
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
END
GO

-- A2. Khách hàng & Ngữ cảnh mặc định (phục vụ RFM & Personalized Cross-sell)
IF OBJECT_ID(N'dbo.Customers', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Customers (
        CustomerId      INT IDENTITY(1,1) PRIMARY KEY,
        ExternalCode    VARCHAR(30)   NULL,       -- Customer ID gốc từ Online Retail II (VD: 13085)
        FullName        NVARCHAR(120) NOT NULL,
        Email           NVARCHAR(150) NULL,
        Phone           VARCHAR(20)   NULL,
        Country         NVARCHAR(60)  NOT NULL DEFAULT N'United Kingdom',
        IsUK            AS (CAST(CASE WHEN Country = N'United Kingdom' THEN 1 ELSE 0 END AS BIT)) PERSISTED,
        PriorOrders     INT           NOT NULL DEFAULT 0 CHECK (PriorOrders >= 0),
        PriorAvgSpend   DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (PriorAvgSpend >= 0),
        LastOrderDate   DATETIME2     NULL,
        PreferredCats   NVARCHAR(200) NULL,              -- VD: "GIFT_DECOR,CHRISTMAS"
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME()
    );
    CREATE UNIQUE INDEX UX_Customers_Email ON dbo.Customers (Email) WHERE Email IS NOT NULL;
    CREATE UNIQUE INDEX UX_Customers_ExternalCode ON dbo.Customers (ExternalCode) WHERE ExternalCode IS NOT NULL;
END
GO

-- A3. Sản phẩm (hỗ trợ cả tên tiếng Anh gốc và tên tiếng Việt trên Mobile App)
IF OBJECT_ID(N'dbo.Products', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Products (
        ProductId       INT IDENTITY(1,1) PRIMARY KEY,
        StockCode       VARCHAR(30)   NOT NULL UNIQUE,   -- SKU gốc (VD: 85123A, 22423, 21498)
        NameVi          NVARCHAR(200) NOT NULL,
        DescriptionEn   NVARCHAR(255) NOT NULL,
        CategoryId      INT           NOT NULL,
        UnitPriceGBP    DECIMAL(10,2) NOT NULL CHECK (UnitPriceGBP >= 0),
        UnitPriceVND    DECIMAL(14,0) NOT NULL CHECK (UnitPriceVND >= 0),
        IsAddon         BIT           NOT NULL DEFAULT 0,
        IsShippingFee   BIT           NOT NULL DEFAULT 0, -- Phân tách POST/C2/DOT/23444
        TotalOrdersHist INT           NOT NULL DEFAULT 0,
        StockQty        INT           NOT NULL DEFAULT 100 CHECK (StockQty >= 0),
        IsActive        BIT           NOT NULL DEFAULT 1,
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT FK_Products_Categories FOREIGN KEY (CategoryId)
            REFERENCES dbo.Categories(CategoryId)
    );
END
GO

-- A4. Giỏ hàng hiện tại (phục vụ Cart-based Cross-sell & Real-time AI scoring)
IF OBJECT_ID(N'dbo.CartItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CartItems (
        CartItemId      INT IDENTITY(1,1) PRIMARY KEY,
        CustomerId      INT           NOT NULL,
        ProductId       INT           NOT NULL,
        Quantity        INT           NOT NULL CHECK (Quantity > 0),
        VariantLabel    NVARCHAR(60)  NOT NULL DEFAULT N'Tiêu chuẩn',
        UnitPriceGBP    DECIMAL(10,2) NOT NULL CHECK (UnitPriceGBP >= 0),
        AddedAt         DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_CartItems_CustProd UNIQUE (CustomerId, ProductId),
        CONSTRAINT FK_CartItems_Customers FOREIGN KEY (CustomerId)
            REFERENCES dbo.Customers(CustomerId),
        CONSTRAINT FK_CartItems_Products FOREIGN KEY (ProductId)
            REFERENCES dbo.Products(ProductId)
    );
END
GO

-- A5. Đơn hàng (Hóa đơn — tương ứng cấp độ Invoice trong Tobit/Two-Part)
IF OBJECT_ID(N'dbo.Orders', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.Orders (
        OrderId         INT IDENTITY(1,1) PRIMARY KEY,
        OrderCode       VARCHAR(30)   NOT NULL UNIQUE,   -- VD: #NC-2048 hoặc Invoice gốc
        CustomerId      INT           NOT NULL,
        OrderDate       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        Country         NVARCHAR(60)  NOT NULL,
        HourOfDay       AS (DATEPART(HOUR, OrderDate)) PERSISTED,
        DayOfWeekNum    AS ((DATEDIFF(DAY, CONVERT(DATETIME2, '1900-01-01', 120), OrderDate) % 7 + 7) % 7) PERSISTED, -- 0=Mon..6=Sun (deterministic, không phụ thuộc DATEFIRST)
        MonthNum        AS (DATEPART(MONTH, OrderDate)) PERSISTED,
        IsPeakSeason    AS (CAST(CASE WHEN DATEPART(MONTH, OrderDate) IN (10,11,12) THEN 1 ELSE 0 END AS BIT)) PERSISTED,
        MainSpendGBP    DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (MainSpendGBP >= 0),
        AddonSpendGBP   DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (AddonSpendGBP >= 0), -- Biến mục tiêu Y (kiểm duyệt trái tại 0)
        HasAddon        AS (CAST(CASE WHEN AddonSpendGBP > 0 THEN 1 ELSE 0 END AS BIT)) PERSISTED,
        DiscountGBP     DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (DiscountGBP >= 0),
        TotalGBP        DECIMAL(12,2) NOT NULL DEFAULT 0 CHECK (TotalGBP >= 0),
        OrderStatus     VARCHAR(25)   NOT NULL DEFAULT 'CONFIRMED'
                        CHECK (OrderStatus IN ('PENDING','CONFIRMED','SHIPPED','COMPLETED','CANCELLED')),
        PostPurchaseExp DATETIME2     NULL,              -- Hạn giữ ưu đãi gộp đơn 15 phút (Scene #1)
        CONSTRAINT FK_Orders_Customers FOREIGN KEY (CustomerId)
            REFERENCES dbo.Customers(CustomerId)
    );
END
GO

-- A6. Chi tiết đơn hàng (Line items)
IF OBJECT_ID(N'dbo.OrderItems', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.OrderItems (
        OrderItemId     INT IDENTITY(1,1) PRIMARY KEY,
        OrderId         INT           NOT NULL,
        ProductId       INT           NOT NULL,
        Quantity        INT           NOT NULL CHECK (Quantity > 0),
        UnitPriceGBP    DECIMAL(10,2) NOT NULL CHECK (UnitPriceGBP >= 0),
        IsAddon         BIT           NOT NULL DEFAULT 0,
        CrossSellSource VARCHAR(30)   NULL,              -- VD: PRE_PURCHASE, CART, PDP, CHECKOUT, POST_PURCHASE, CONTEXTUAL_ML
        DiscountPct     DECIMAL(5,2)  NOT NULL DEFAULT 0 CHECK (DiscountPct BETWEEN 0 AND 100),
        LineTotalGBP    AS (CAST(Quantity * UnitPriceGBP * (1 - DiscountPct / 100.0) AS DECIMAL(12,2))) PERSISTED,
        CONSTRAINT FK_OrderItems_Orders FOREIGN KEY (OrderId)
            REFERENCES dbo.Orders(OrderId) ON DELETE CASCADE,
        CONSTRAINT FK_OrderItems_Products FOREIGN KEY (ProductId)
            REFERENCES dbo.Products(ProductId)
    );
END
GO

/* ============================================================================
   PHẦN B: CÁC BẢNG AI / ML CROSS-SELL & THEO DÕI HÀNH VI
   ============================================================================ */

-- B1. Quản lý phiên bản mô hình ML đã huấn luyện
IF OBJECT_ID(N'dbo.ModelVersions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.ModelVersions (
        ModelVersionId  INT IDENTITY(1,1) PRIMARY KEY,
        ModelName       VARCHAR(60)   NOT NULL,          -- TwoPartHurdle, TobitTypeI, BaselineOLS, ContextualRecommender
        VersionTag      VARCHAR(30)   NOT NULL,          -- VD: v1.0-expanded
        ArtifactPath    NVARCHAR(260) NOT NULL,          -- VD: models/expanded/contextual_recommender.joblib
        MetricName      VARCHAR(40)   NOT NULL,          -- VD: Mean_ROC_AUC, MAE, Hit@3
        MetricValue     DECIMAL(10,4) NOT NULL,
        IsActive        BIT           NOT NULL DEFAULT 1,
        TrainedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT UQ_ModelVersions UNIQUE (ModelName, VersionTag)
    );
END
GO

-- B2. Lưu log suy luận mô hình theo ngữ cảnh (phục vụ báo cáo, kiểm chứng & A/B testing)
IF OBJECT_ID(N'dbo.CrossSellPredictions', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CrossSellPredictions (
        PredictionId    BIGINT IDENTITY(1,1) PRIMARY KEY,
        CustomerId      INT           NULL,
        OrderId         INT           NULL,
        FlowType        VARCHAR(30)   NOT NULL,          -- CONTEXTUAL, PRE_PURCHASE, CART, CHECKOUT, POST_PURCHASE, SEARCH, PDP
        MainSpendGBP    DECIMAL(12,2) NOT NULL DEFAULT 0,
        Country         NVARCHAR(60)  NOT NULL,
        IsPeakSeason    BIT           NOT NULL DEFAULT 0,
        PBbuyTwoPart    DECIMAL(6,4)  NOT NULL,          -- P(Y > 0 | X)
        EAmtTwoPartGBP  DECIMAL(12,2) NOT NULL,          -- E[Y | Y > 0, X]
        ExpectedTwoPart DECIMAL(12,2) NOT NULL,          -- E[Y | X] = P_buy * E_amt
        TobitPredGBP    DECIMAL(12,2) NOT NULL,          -- E[Y | X] >= 0 từ Tobit MLE
        OlsPredGBP      DECIMAL(12,2) NOT NULL,          -- OLS Baseline (có thể âm!)
        MatrixCell      VARCHAR(30)   NOT NULL,          -- O1_KHACH_HANG_VANG .. O4_IT_TIEM_NANG
        CreatedAt       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT FK_Predictions_Customers FOREIGN KEY (CustomerId)
            REFERENCES dbo.Customers(CustomerId),
        CONSTRAINT FK_Predictions_Orders FOREIGN KEY (OrderId)
            REFERENCES dbo.Orders(OrderId)
    );
END
GO

-- B3. Lưu chi tiết từng sản phẩm Add-on được ML đề xuất & trạng thái chuyển đổi (CTR / Conversion)
IF OBJECT_ID(N'dbo.CrossSellRecommendations', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.CrossSellRecommendations (
        RecId           BIGINT IDENTITY(1,1) PRIMARY KEY,
        PredictionId    BIGINT        NOT NULL,
        ProductId       INT           NOT NULL,          -- SKU Add-on được gợi ý
        RankOrder       INT           NOT NULL CHECK (RankOrder >= 1),
        PredictedProb   DECIMAL(6,4)  NOT NULL,          -- P(SKU_j | X_context) từ Logistic Recommender
        OfferedDiscount DECIMAL(5,2)  NOT NULL DEFAULT 0,
        IsClicked       BIT           NOT NULL DEFAULT 0,
        IsAccepted      BIT           NOT NULL DEFAULT 0, -- 1 nếu khách bấm "+ Thêm"
        RespondedAt     DATETIME2     NULL,
        CONSTRAINT FK_Recs_Predictions FOREIGN KEY (PredictionId)
            REFERENCES dbo.CrossSellPredictions(PredictionId) ON DELETE CASCADE,
        CONSTRAINT FK_Recs_Products FOREIGN KEY (ProductId)
            REFERENCES dbo.Products(ProductId)
    );
END
GO

-- B4. Lưu chuỗi hành vi người dùng (phục vụ Scene #5 Search & Scene #9 Sequential A→B→C→D)
IF OBJECT_ID(N'dbo.UserBehaviorEvents', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.UserBehaviorEvents (
        EventId         BIGINT IDENTITY(1,1) PRIMARY KEY,
        CustomerId      INT           NOT NULL,
        SessionId       VARCHAR(64)   NOT NULL,
        EventType       VARCHAR(25)   NOT NULL
                        CHECK (EventType IN ('VIEW_PRODUCT','SEARCH','ADD_CART','REMOVE_CART','CHECKOUT','PURCHASE','CLICK_REC')),
        ProductId       INT           NULL,
        SearchKeyword   NVARCHAR(120) NULL,
        EventTime       DATETIME2     NOT NULL DEFAULT SYSDATETIME(),
        CONSTRAINT FK_Events_Customers FOREIGN KEY (CustomerId)
            REFERENCES dbo.Customers(CustomerId),
        CONSTRAINT FK_Events_Products FOREIGN KEY (ProductId)
            REFERENCES dbo.Products(ProductId)
    );
END
GO

/* ============================================================================
   PHẦN C: INDEX TỐI ƯU TRUY VẤN
   ============================================================================ */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Products_Category_Addon')
    CREATE INDEX IX_Products_Category_Addon ON dbo.Products (CategoryId, IsAddon, IsActive);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Orders_Customer_Date')
    CREATE INDEX IX_Orders_Customer_Date ON dbo.Orders (CustomerId, OrderDate DESC) INCLUDE (MainSpendGBP, AddonSpendGBP, HasAddon);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_OrderItems_Order_Addon')
    CREATE INDEX IX_OrderItems_Order_Addon ON dbo.OrderItems (OrderId, IsAddon, ProductId);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Predictions_Cell_Date')
    CREATE INDEX IX_Predictions_Cell_Date ON dbo.CrossSellPredictions (MatrixCell, CreatedAt DESC);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_Events_Session_Time')
    CREATE INDEX IX_Events_Session_Time ON dbo.UserBehaviorEvents (SessionId, EventTime ASC) INCLUDE (EventType, ProductId);
GO

/* ============================================================================
   PHẦN D: VIEWS PHÂN TÍCH (KẾT NỐI TRỰC TIẾP VỚI MÔ HÌNH TOBIT & TWO-PART)
   ============================================================================ */

-- D1. View trích xuất đặc trưng cấp độ hóa đơn cho mô hình ML (kiểm duyệt tại Y = 0)
CREATE OR ALTER VIEW dbo.vw_InvoiceTobitFeatures AS
SELECT
    o.OrderId,
    o.OrderCode,
    o.CustomerId,
    o.OrderDate,
    o.Country,
    c.IsUK,
    o.HourOfDay,
    o.DayOfWeekNum,
    o.MonthNum,
    o.IsPeakSeason,
    o.MainSpendGBP,
    o.AddonSpendGBP,                                   -- Biến mục tiêu Y
    o.HasAddon,                                        -- Nhãn nhị phân Part 1 (Y > 0)
    COUNT(DISTINCT CASE WHEN oi.IsAddon = 0 THEN oi.ProductId END) AS NUniqueMainItems,
    ISNULL(SUM(CASE WHEN oi.IsAddon = 0 THEN oi.Quantity ELSE 0 END), 0) AS MainQuantity,
    c.PriorOrders,
    c.PriorAvgSpend
FROM dbo.Orders o
INNER JOIN dbo.Customers c ON c.CustomerId = o.CustomerId
LEFT JOIN dbo.OrderItems oi ON oi.OrderId = o.OrderId
WHERE o.OrderStatus <> 'CANCELLED'
GROUP BY
    o.OrderId, o.OrderCode, o.CustomerId, o.OrderDate, o.Country, c.IsUK,
    o.HourOfDay, o.DayOfWeekNum, o.MonthNum, o.IsPeakSeason,
    o.MainSpendGBP, o.AddonSpendGBP, o.HasAddon, c.PriorOrders, c.PriorAvgSpend;
GO

-- D2. View đo hiệu quả chuyển đổi Cross-Sell theo từng ô Ma trận 4 ô
CREATE OR ALTER VIEW dbo.vw_CrossSellPerformanceByCell AS
SELECT
    p.MatrixCell,
    COUNT(DISTINCT p.PredictionId) AS TotalPredictions,
    CAST(AVG(p.PBbuyTwoPart) * 100 AS DECIMAL(5,2)) AS AvgProbPct,
    CAST(AVG(p.ExpectedTwoPart) AS DECIMAL(10,2)) AS AvgExpectedAddonGBP,
    CAST(AVG(p.TobitPredGBP) AS DECIMAL(10,2)) AS AvgTobitGBP,
    SUM(CASE WHEN p.OlsPredGBP < 0 THEN 1 ELSE 0 END) AS OlsNegativeCount,
    COUNT(r.RecId) AS TotalShownRecs,
    SUM(CASE WHEN r.IsAccepted = 1 THEN 1 ELSE 0 END) AS TotalAcceptedRecs,
    CAST(
        CASE WHEN COUNT(r.RecId) > 0
             THEN 100.0 * SUM(CASE WHEN r.IsAccepted = 1 THEN 1 ELSE 0 END) / COUNT(r.RecId)
             ELSE 0 END AS DECIMAL(5,2)
    ) AS AcceptanceRatePct
FROM dbo.CrossSellPredictions p
LEFT JOIN dbo.CrossSellRecommendations r ON r.PredictionId = p.PredictionId
GROUP BY p.MatrixCell;
GO

/* ============================================================================
   PHẦN E: STORED PROCEDURE DEMO NGHIỆP VỤ (POST-PURCHASE GỘP ĐƠN -20%)
   ============================================================================ */
CREATE OR ALTER PROCEDURE dbo.sp_AddPostPurchaseUpsell
    @OrderCode      VARCHAR(30),
    @AddonStockCode VARCHAR(30),
    @DiscountPct    DECIMAL(5,2) = 20.0
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @OrderId INT, @PostPurchaseExp DATETIME2, @ProductId INT, @UnitPrice DECIMAL(10,2);

    SELECT @OrderId = OrderId, @PostPurchaseExp = PostPurchaseExp
    FROM dbo.Orders
    WHERE OrderCode = @OrderCode;

    IF @OrderId IS NULL
    BEGIN
        RAISERROR(N'Không tìm thấy đơn hàng.', 16, 1);
        RETURN;
    END

    IF @PostPurchaseExp IS NOT NULL AND SYSDATETIME() > @PostPurchaseExp
    BEGIN
        RAISERROR(N'Đã hết thời hạn giữ ưu đãi gộp đơn 15 phút.', 16, 1);
        RETURN;
    END

    SELECT @ProductId = ProductId, @UnitPrice = UnitPriceGBP
    FROM dbo.Products
    WHERE StockCode = @AddonStockCode AND IsActive = 1;

    IF @ProductId IS NULL
    BEGIN
        RAISERROR(N'Không tìm thấy sản phẩm mua kèm.', 16, 1);
        RETURN;
    END

    INSERT INTO dbo.OrderItems (OrderId, ProductId, Quantity, UnitPriceGBP, IsAddon, CrossSellSource, DiscountPct)
    VALUES (@OrderId, @ProductId, 1, @UnitPrice, 1, 'POST_PURCHASE', @DiscountPct);

    UPDATE dbo.Orders
    SET AddonSpendGBP = AddonSpendGBP + (@UnitPrice * (1 - @DiscountPct / 100.0)),
        DiscountGBP   = DiscountGBP   + (@UnitPrice * (@DiscountPct / 100.0)),
        TotalGBP      = TotalGBP      + (@UnitPrice * (1 - @DiscountPct / 100.0))
    WHERE OrderId = @OrderId;

    SELECT OrderCode, MainSpendGBP, AddonSpendGBP, DiscountGBP, TotalGBP
    FROM dbo.Orders
    WHERE OrderId = @OrderId;
END;
GO

PRINT N'✅ Khởi tạo schema NoelCraftCrossSellDB thành công!';
GO
