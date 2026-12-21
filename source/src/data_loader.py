"""
Mô-đun tải và chuẩn bị dữ liệu kiểm chứng (Verification Data Loader).
Bộ dữ liệu: Online Retail II (UCI Machine Learning Repository).
Mục đích:
    - Nhận diện chính xác sản phẩm mua kèm / phụ phí (Add-on items: postage, carriage, wrap, gift wrap, gift bag).
    - Tổng hợp theo cấp độ hóa đơn (Basket level).
    - Phân chia Train (70%) - Val (15%) - Test (15%) phân tầng, hoàn toàn không rò rỉ dữ liệu (No Data Leakage).
"""

import os
import re
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

# Biểu thức chính quy nhận diện sản phẩm add-on / quà tặng kèm / phụ phí vận chuyển đóng gói
ADDON_REGEX = r'\bpostage\b|\bcarriage\b|\bwrap\b|\bwrapping\b|\bgift wrap\b|\bgift bag\b|\bgift box\b'

# Danh mục sản phẩm chính (Nhóm B)
CATEGORY_PATTERNS = [
    ('CHRISTMAS', r'christmas|xmas|santa|reindeer|advent|snowman|bauble|wreath|tinsel'),
    ('GIFT_DECOR', r'gift|heart|candle|frame|lantern|ornament|sign|plaque|bunting|fairy|ribbon'),
    ('KITCHEN_HOME', r'mug|cup|tea|coffee|cake|plate|bowl|kitchen|jar|tin|bottle|lunch|apron|towel|cushion'),
    ('STATIONERY_CRAFT', r'pen|pencil|notebook|card|sticker|paper|tape|craft|stamp|envelope|diary|book'),
]
CATEGORY_DUMMIES = ['cat_CHRISTMAS', 'cat_GIFT_DECOR', 'cat_KITCHEN_HOME', 'cat_STATIONERY_CRAFT']
COUNTRY_KEEP = ['United Kingdom', 'Germany', 'France', 'EIRE']
COUNTRY_DUMMIES = ['country_Germany', 'country_France', 'country_EIRE', 'country_Other']

CORE_CONTINUOUS = ['main_spend', 'main_quantity', 'hour_of_day', 'day_of_week']
CORE_BINARY = ['is_uk']

EXPANDED_CONTINUOUS = CORE_CONTINUOUS + [
    'n_unique_items', 'avg_item_price', 'max_item_price',
    'prior_orders', 'prior_avg_spend', 'recency_days', 'month',
]
EXPANDED_BINARY = CORE_BINARY + ['is_returning', 'is_peak_season'] + CATEGORY_DUMMIES + COUNTRY_DUMMIES


def _classify_item_categories(descriptions: pd.Series) -> np.ndarray:
    """Phân nhóm ngành hàng từ mô tả sản phẩm (Description)."""
    desc_lower = descriptions.fillna('').astype(str).str.lower()
    conditions = [desc_lower.str.contains(pat, regex=True) for _, pat in CATEGORY_PATTERNS]
    choices = [name for name, _ in CATEGORY_PATTERNS]
    return np.select(conditions, choices, default='OTHER')


def load_and_preprocess_raw(csv_path: str) -> pd.DataFrame:
    """Đọc dữ liệu thô từ file CSV và làm sạch."""
    if not os.path.exists(csv_path):
        raise FileNotFoundError(f"Không tìm thấy file: {csv_path}")
        
    print(f"[DATA] Đang tải dữ liệu từ {csv_path}...")
    df = pd.read_csv(csv_path, parse_dates=['InvoiceDate'], low_memory=False)
    initial_rows = len(df)
    
    # 1. Loại bỏ đơn hủy (Invoice bắt đầu bằng 'C') và số lượng <= 0
    df = df[~df['Invoice'].astype(str).str.startswith('C')].copy()
    df = df[df['Quantity'] > 0]
    
    # 2. Loại bỏ đơn thiếu Customer ID để bảo đảm tính xác thực
    df = df.dropna(subset=['Customer ID'])
    
    # 3. Tính thành tiền từng dòng SKU
    df['TotalPrice'] = df['Quantity'] * df['Price']
    
    # 4. Gán nhãn sản phẩm Add-on
    df['is_addon'] = df['Description'].str.lower().str.contains(ADDON_REGEX, regex=True, na=False)
    
    print(f"[DATA] Làm sạch: Giữ lại {len(df):,} / {initial_rows:,} dòng hợp lệ.")
    return df


def _add_dynamic_rfm_features(invoice_df: pd.DataFrame) -> pd.DataFrame:
    """Tính đặc trưng lịch sử khách hàng (RFM động) chỉ từ các đơn TRƯỚC thời điểm hiện tại."""
    df_sorted = invoice_df.sort_values(['customer_id', 'invoice_date', 'Invoice']).copy()
    grp = df_sorted.groupby('customer_id', sort=False)

    df_sorted['prior_orders'] = grp.cumcount()
    df_sorted['is_returning'] = (df_sorted['prior_orders'] > 0).astype(int)

    prior_cum_spend = grp['total_spend'].cumsum() - df_sorted['total_spend']
    df_sorted['prior_avg_spend'] = np.where(
        df_sorted['prior_orders'] > 0,
        prior_cum_spend / df_sorted['prior_orders'],
        0.0,
    )

    prev_date = grp['invoice_date'].shift(1)
    recency = (df_sorted['invoice_date'] - prev_date).dt.total_seconds() / 86400.0
    df_sorted['recency_days'] = recency.fillna(0.0).clip(lower=0.0)
    return df_sorted


def aggregate_to_invoices(df: pd.DataFrame, include_expanded: bool = True) -> pd.DataFrame:
    """Tổng hợp dữ liệu chi tiết về từng hóa đơn (Invoice), kèm 4 nhóm đặc trưng mở rộng."""
    print("[DATA] Tổng hợp cấp độ giỏ hàng (Basket level)...")
    work = df.copy()
    is_main = ~work['is_addon']
    work['main_qty'] = np.where(is_main, work['Quantity'], 0)
    work['main_total'] = np.where(is_main, work['TotalPrice'], 0.0)
    work['addon_total'] = np.where(work['is_addon'], work['TotalPrice'], 0.0)

    invoice_df = work.groupby('Invoice', sort=False).agg(
        customer_id=('Customer ID', 'first'),
        invoice_date=('InvoiceDate', 'first'),
        country=('Country', 'first'),
        total_spend=('TotalPrice', 'sum'),
        main_quantity=('main_qty', 'sum'),
        main_spend=('main_total', 'sum'),
        addon_spend=('addon_total', 'sum'),
    ).reset_index()

    # Đặc trưng thời gian và địa lý cốt lõi
    invoice_df['hour_of_day'] = invoice_df['invoice_date'].dt.hour
    invoice_df['day_of_week'] = invoice_df['invoice_date'].dt.dayofweek
    invoice_df['is_uk'] = (invoice_df['country'] == 'United Kingdom').astype(int)
    invoice_df['has_addon'] = (invoice_df['addon_spend'] > 0).astype(int)

    if include_expanded:
        main_items = work[is_main].copy()
        # Nhóm A: Cấu trúc & giá trị đơn vị giỏ hàng
        basket_struct = main_items.groupby('Invoice', sort=False).agg(
            n_unique_items=('StockCode', 'nunique'),
            max_item_price=('Price', 'max'),
        ).reset_index()
        invoice_df = invoice_df.merge(basket_struct, on='Invoice', how='left')
        invoice_df['n_unique_items'] = invoice_df['n_unique_items'].fillna(0).astype(int)
        invoice_df['max_item_price'] = invoice_df['max_item_price'].fillna(0.0)
        invoice_df['avg_item_price'] = np.where(
            invoice_df['main_quantity'] > 0,
            invoice_df['main_spend'] / invoice_df['main_quantity'],
            0.0,
        )

        # Nhóm B: Ngành hàng chủ đạo theo chi tiêu sản phẩm chính
        main_items['item_category'] = _classify_item_categories(main_items['Description'])
        cat_spend = (
            main_items.groupby(['Invoice', 'item_category'], sort=False)['TotalPrice']
            .sum()
            .reset_index()
            .sort_values(['Invoice', 'TotalPrice'], ascending=[True, False])
            .drop_duplicates(subset=['Invoice'])
            .rename(columns={'item_category': 'main_category'})[['Invoice', 'main_category']]
        )
        invoice_df = invoice_df.merge(cat_spend, on='Invoice', how='left')
        invoice_df['main_category'] = invoice_df['main_category'].fillna('OTHER')
        for cat_name in ['CHRISTMAS', 'GIFT_DECOR', 'KITCHEN_HOME', 'STATIONERY_CRAFT']:
            invoice_df[f'cat_{cat_name}'] = (invoice_df['main_category'] == cat_name).astype(int)

        # Nhóm C: RFM động (tính trước khi lọc outlier hoặc sau? Tính trên toàn bộ lịch sử hợp lệ)
        invoice_df = _add_dynamic_rfm_features(invoice_df)

        # Nhóm D: Mùa vụ & Thị trường chi tiết
        invoice_df['month'] = invoice_df['invoice_date'].dt.month
        invoice_df['is_peak_season'] = invoice_df['month'].isin([11, 12]).astype(int)
        invoice_df['country_group'] = np.where(
            invoice_df['country'].isin(COUNTRY_KEEP),
            invoice_df['country'],
            'Other',
        )
        for c_name in ['Germany', 'France', 'EIRE', 'Other']:
            invoice_df[f'country_{c_name}'] = (invoice_df['country_group'] == c_name).astype(int)

    # Lọc ngoại lệ bán buôn cực đoan (wholesale outliers)
    invoice_df = invoice_df[
        (invoice_df['total_spend'] <= 3000) &
        (invoice_df['main_quantity'] <= 1000)
    ].copy()

    n_total = len(invoice_df)
    n_zero = (invoice_df['addon_spend'] == 0).sum()
    print(f"[DATA] Tổng số hóa đơn sau tổng hợp: {n_total:,}")
    print(f"[DATA] Số hóa đơn kiểm duyệt tại ngưỡng 0 (Y=0): {n_zero:,} ({n_zero / n_total * 100:.2f}%)")
    print(f"[DATA] Số hóa đơn có mua add-on (Y>0): {n_total - n_zero:,} ({(n_total - n_zero) / n_total * 100:.2f}%)")

    return invoice_df


def prepare_datasets(
    invoice_df: pd.DataFrame,
    random_state: int = 42,
    feature_mode: str = "core",
):
    """
    Phân chia Train (70%) / Validation (15%) / Test (15%) phân tầng theo has_addon.
    feature_mode: 'core' (5 biến) hoặc 'expanded' (bộ đặc trưng mở rộng Tài liệu 4).
    Chuẩn hóa StandardScaler chỉ học trên tập Train.
    """
    if feature_mode == "expanded":
        continuous_features = list(EXPANDED_CONTINUOUS)
        binary_features = list(EXPANDED_BINARY)
    elif feature_mode == "core":
        continuous_features = list(CORE_CONTINUOUS)
        binary_features = list(CORE_BINARY)
    else:
        raise ValueError(f"feature_mode không hợp lệ: {feature_mode}")

    all_features = continuous_features + binary_features
    target_col = 'addon_spend'

    X = invoice_df[all_features].copy()
    y = invoice_df[target_col].copy()
    strat = invoice_df['has_addon']

    # Tách 70% Train, 30% Temp
    X_train, X_temp, y_train, y_temp = train_test_split(
        X, y, test_size=0.30, random_state=random_state, stratify=strat
    )

    # Tách tiếp 15% Val và 15% Test
    temp_strat = (y_temp > 0).astype(int)
    X_val, X_test, y_val, y_test = train_test_split(
        X_temp, y_temp, test_size=0.50, random_state=random_state, stratify=temp_strat
    )

    # Chuẩn hóa biến liên tục CHỈ trên Train (Anti-leakage)
    scaler = StandardScaler()
    scaler.fit(X_train[continuous_features])

    def transform_df(df_in):
        scaled_cont = pd.DataFrame(
            scaler.transform(df_in[continuous_features]),
            columns=continuous_features,
            index=df_in.index,
        )
        return pd.concat([scaled_cont, df_in[binary_features]], axis=1)

    X_train_scaled = transform_df(X_train)
    X_val_scaled = transform_df(X_val)
    X_test_scaled = transform_df(X_test)

    print(f"[DATA SPLIT] ({feature_mode}) Train: {len(X_train):,} | Val: {len(X_val):,} | Test: {len(X_test):,}")
    return {
        'X_train': X_train_scaled, 'y_train': y_train,
        'X_val': X_val_scaled, 'y_val': y_val,
        'X_test': X_test_scaled, 'y_test': y_test,
        'X_train_raw': X_train, 'X_val_raw': X_val, 'X_test_raw': X_test,
        'scaler': scaler,
        'features': all_features,
        'continuous_features': continuous_features,
        'binary_features': binary_features,
    }
