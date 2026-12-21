/* ============================================================================
   NOELCRAFT AI — SEED DỮ LIỆU MẪU (SQL SERVER / SSMS)
   Chạy sau khi đã thực thi file schema_ssms.sql.
   ============================================================================ */
USE NoelCraftCrossSellDB;
GO

-- 1. DANH MỤC SẢN PHẨM
IF NOT EXISTS (SELECT 1 FROM dbo.Categories)
BEGIN
    INSERT INTO dbo.Categories (CategoryCode, CategoryNameVi, CategoryNameEn, IsAddonCategory)
    VALUES
        ('GIFT_DECOR',       N'Quà tặng & Trang trí',      N'Gift & Decor',       0),
        ('KITCHEN_HOME',     N'Nhà bếp & Gia dụng',        N'Kitchen & Home',     0),
        ('CHRISTMAS',        N'Đồ Giáng sinh & Lễ hội',    N'Christmas',          0),
        ('STATIONERY_CRAFT', N'Văn phòng phẩm & Thủ công', N'Stationery & Craft', 0),
        ('OTHER',            N'Túi xách & Khác',           N'Bags & Other',       0),
        ('ADD_ON',           N'Sản phẩm mua kèm / Quà kèm',N'Add-on Items',       1);
END
GO

-- 2. SẢN PHẨM TIÊU BIỂU TỪ ONLINE RETAIL II (1 GBP = 32,000 VND)
DECLARE @CatGift INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'GIFT_DECOR');
DECLARE @CatKit  INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'KITCHEN_HOME');
DECLARE @CatXmas INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'CHRISTMAS');
DECLARE @CatStat INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'STATIONERY_CRAFT');
DECLARE @CatOth  INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'OTHER');
DECLARE @CatAdd  INT = (SELECT CategoryId FROM dbo.Categories WHERE CategoryCode = 'ADD_ON');

MERGE dbo.Products AS tgt
USING (VALUES
    ('85123A', N'Đèn nến trái tim treo trắng',       N'WHITE HANGING HEART T-LIGHT HOLDER', @CatGift, 2.95,  94000,  0, 0, 5188),
    ('22423',  N'Kệ bày bánh ngọt 3 tầng Regency',   N'REGENCY CAKESTAND 3 TIER',           @CatKit,  12.75, 408000, 0, 0, 3428),
    ('85099B', N'Túi cỡ đại đỏ chấm bi trắng',       N'JUMBO BAG RED RETROSPOT',            @CatOth,  1.95,  62000,  0, 0, 3360),
    ('84879',  N'Vật trang trí chim đủ màu',         N'ASSORTED COLOUR BIRD ORNAMENT',      @CatGift, 1.69,  54000,  0, 0, 2777),
    ('20725',  N'Túi đựng hộp cơm đỏ chấm bi',       N'LUNCH BAG RED RETROSPOT',            @CatKit,  1.65,  53000,  0, 0, 2678),
    ('21212',  N'Gói 72 giấy lót bánh chấm bi',      N'PACK OF 72 RETROSPOT CAKE CASES',    @CatKit,  0.55,  18000,  0, 0, 2654),
    ('22139',  N'Bộ ấm tách trà gốm 11 món',         N'RETROSPOT TEA SET CERAMIC 11 PC',    @CatKit,  4.95,  158000, 0, 0, 1838),
    ('22086',  N'Dây xích giấy Noel thập niên 50',   N'PAPER CHAIN KIT 50''S CHRISTMAS',    @CatXmas, 2.95,  94000,  0, 0, 1691),
    ('22941',  N'Dây đèn Noel 10 chú tuần lộc',      N'CHRISTMAS LIGHTS 10 REINDEER',       @CatXmas, 8.45,  270000, 0, 0, 406),
    ('20972',  N'Hộp vải nỉ hồng - kem đựng đồ',     N'PINK CREAM FELT CRAFT TRINKET BOX',  @CatStat, 1.25,  40000,  0, 0, 1224),
    ('21506',  N'Thiệp sinh nhật chữ nghệ thuật',    N'FANCY FONT BIRTHDAY CARD',           @CatStat, 0.42,  13000,  0, 0, 740),
    ('21498',  N'Giấy gói quà đỏ chấm bi',           N'RED RETROSPOT WRAP',                 @CatAdd,  0.42,  13000,  1, 0, 810),
    ('21500',  N'Giấy gói quà hồng chấm bi',         N'PINK POLKADOT WRAP',                 @CatAdd,  0.42,  13000,  1, 0, 495),
    ('16161P', N'Giấy gói quà hoa hồng Anh',         N'WRAP ENGLISH ROSE',                  @CatAdd,  0.42,  13000,  1, 0, 440),
    ('22046',  N'Giấy gói quà tiệc trà',             N'TEA PARTY WRAPPING PAPER',           @CatAdd,  0.42,  13000,  1, 0, 207),
    ('23351',  N'Cuộn giấy gói Noel thập niên 50',   N'ROLL WRAP 50''S CHRISTMAS',          @CatAdd,  1.25,  40000,  1, 0, 271),
    ('23349',  N'Cuộn giấy gói Noel cổ điển',        N'ROLL WRAP VINTAGE CHRISTMAS',        @CatAdd,  1.25,  40000,  1, 0, 246),
    ('37503',  N'Kệ bánh giờ trà kèm hộp quà',       N'TEA TIME CAKE STAND IN GIFT BOX',    @CatAdd,  10.62, 340000, 1, 0, 465),
    ('POST',   N'Phí bưu chính & bảo hiểm đơn',      N'POSTAGE',                            @CatAdd,  18.00, 576000, 1, 1, 1838),
    ('C2',     N'Phí giao hàng chuyên dụng',         N'CARRIAGE',                           @CatAdd,  50.00, 1600000,1, 1, 248)
) AS src (StockCode, NameVi, DescriptionEn, CategoryId, UnitPriceGBP, UnitPriceVND, IsAddon, IsShippingFee, TotalOrdersHist)
ON tgt.StockCode = src.StockCode
WHEN NOT MATCHED THEN
    INSERT (StockCode, NameVi, DescriptionEn, CategoryId, UnitPriceGBP, UnitPriceVND, IsAddon, IsShippingFee, TotalOrdersHist)
    VALUES (src.StockCode, src.NameVi, src.DescriptionEn, src.CategoryId, src.UnitPriceGBP, src.UnitPriceVND, src.IsAddon, src.IsShippingFee, src.TotalOrdersHist);
GO

-- 3. KHÁCH HÀNG MẪU (ĐẠI DIỆN CÁC NGỮ CẢNH UK / GERMANY / FRANCE)
IF NOT EXISTS (SELECT 1 FROM dbo.Customers)
BEGIN
    INSERT INTO dbo.Customers (ExternalCode, FullName, Email, Country, PriorOrders, PriorAvgSpend, PreferredCats)
    VALUES
        ('13085', N'Nguyễn Minh Anh',  N'minhanh@example.com',  N'United Kingdom', 0,   0.00,   N'GIFT_DECOR'),
        ('12471', N'Lukas Müller',     N'lukas.m@example.de',   N'Germany',        5,   420.00, N'CHRISTMAS,KITCHEN_HOME'),
        ('12567', N'Claire Dupont',    N'claire.d@example.fr',  N'France',         3,   280.50, N'GIFT_DECOR,STATIONERY_CRAFT');
END
GO

-- 4. PHIÊN BẢN MÔ HÌNH ML ĐÃ HUẤN LUYỆN
MERGE dbo.ModelVersions AS tgt
USING (VALUES
    ('TwoPartHurdle',         'v1.0-expanded', 'models/expanded/twopart_model.joblib',          'MAE_GBP',      10.8155),
    ('TobitTypeI',            'v1.0-expanded', 'models/expanded/tobit_model.joblib',            'Neg_Pred_Pct',  0.0000),
    ('BaselineOLS',           'v1.0-expanded', 'models/expanded/ols_model.joblib',              'Neg_Pred_Pct',  8.4000),
    ('ContextualRecommender', 'v1.0-l2-ml',    'models/expanded/contextual_recommender.joblib', 'Mean_ROC_AUC',  0.7693),
    ('ContextualRecommender', 'v1.0-hit3',     'models/expanded/contextual_recommender.joblib', 'Hit@3',         0.4967),
    ('ContextualRecommender', 'v1.0-hit5',     'models/expanded/contextual_recommender.joblib', 'Hit@5',         0.6341)
) AS src (ModelName, VersionTag, ArtifactPath, MetricName, MetricValue)
ON tgt.ModelName = src.ModelName AND tgt.VersionTag = src.VersionTag
WHEN NOT MATCHED THEN
    INSERT (ModelName, VersionTag, ArtifactPath, MetricName, MetricValue)
    VALUES (src.ModelName, src.VersionTag, src.ArtifactPath, src.MetricName, src.MetricValue);
GO

-- 5. ĐƠN HÀNG MẪU #NC-2048 & KẾT QUẢ DỰ BÁO ML ĐỂ DEMO TRÊN SSMS
DECLARE @CustUK INT = (SELECT CustomerId FROM dbo.Customers WHERE ExternalCode = '13085');
DECLARE @CustDE INT = (SELECT CustomerId FROM dbo.Customers WHERE ExternalCode = '12471');
DECLARE @ProdCake INT = (SELECT ProductId FROM dbo.Products WHERE StockCode = '22423');
DECLARE @ProdXmas INT = (SELECT ProductId FROM dbo.Products WHERE StockCode = '22086');
DECLARE @ProdWrap50 INT = (SELECT ProductId FROM dbo.Products WHERE StockCode = '23351');
DECLARE @ProdRose INT = (SELECT ProductId FROM dbo.Products WHERE StockCode = '16161P');

IF NOT EXISTS (SELECT 1 FROM dbo.Orders WHERE OrderCode = '#NC-2048')
BEGIN
    INSERT INTO dbo.Orders (OrderCode, CustomerId, Country, MainSpendGBP, AddonSpendGBP, TotalGBP, OrderStatus, PostPurchaseExp)
    VALUES ('#NC-2048', @CustUK, N'United Kingdom', 12.75, 0.00, 12.75, 'CONFIRMED', DATEADD(MINUTE, 15, SYSDATETIME()));

    DECLARE @OrderId INT = SCOPE_IDENTITY();
    INSERT INTO dbo.OrderItems (OrderId, ProductId, Quantity, UnitPriceGBP, IsAddon)
    VALUES (@OrderId, @ProdCake, 1, 12.75, 0);

    INSERT INTO dbo.CrossSellPredictions (CustomerId, OrderId, FlowType, MainSpendGBP, Country, IsPeakSeason, PBbuyTwoPart, EAmtTwoPartGBP, ExpectedTwoPart, TobitPredGBP, OlsPredGBP, MatrixCell)
    VALUES
        (@CustUK, @OrderId, 'CONTEXTUAL', 5.90,  N'United Kingdom', 0, 0.0758, 25.66,  1.94,  2.10, -1.04, 'O4_IT_TIEM_NANG'),
        (@CustDE, NULL,     'CONTEXTUAL', 55.00, N'Germany',        1, 0.8310, 59.66, 49.58, 54.65, 52.68, 'O1_KHACH_HANG_VANG');

    DECLARE @PredDE BIGINT = (SELECT TOP 1 PredictionId FROM dbo.CrossSellPredictions WHERE MatrixCell = 'O1_KHACH_HANG_VANG' ORDER BY PredictionId DESC);
    INSERT INTO dbo.CrossSellRecommendations (PredictionId, ProductId, RankOrder, PredictedProb, OfferedDiscount, IsClicked, IsAccepted)
    VALUES
        (@PredDE, @ProdWrap50, 1, 0.0177, 0.00, 1, 1),
        (@PredDE, @ProdRose,   2, 0.0133, 0.00, 1, 0);
END
GO

-- KIỂM TRA NHANH SAU KHI SEED
SELECT * FROM dbo.vw_InvoiceTobitFeatures;
SELECT * FROM dbo.vw_CrossSellPerformanceByCell;
SELECT * FROM dbo.ModelVersions;
GO

PRINT N'✅ Seed dữ liệu mẫu thành công! Có thể chạy thử: EXEC dbo.sp_AddPostPurchaseUpsell ''#NC-2048'', ''16161P'', 20.0;';
GO
