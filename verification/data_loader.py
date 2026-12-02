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


def aggregate_to_invoices(df: pd.DataFrame) -> pd.DataFrame:
    """Tổng hợp dữ liệu chi tiết về từng hóa đơn (Invoice)."""
    print("[DATA] Tổng hợp cấp độ giỏ hàng (Basket level)...")
    
    invoice_df = df.groupby('Invoice').agg(
        customer_id=('Customer ID', 'first'),
        invoice_date=('InvoiceDate', 'first'),
        country=('Country', 'first'),
        total_spend=('TotalPrice', 'sum'),
        # Số lượng sản phẩm chính (không tính món add-on) -> Tránh Target Leakage
        main_quantity=('Quantity', lambda s: s[~df.loc[s.index, 'is_addon']].sum()),
        # Chi tiêu cho sản phẩm chính
        main_spend=('TotalPrice', lambda s: s[~df.loc[s.index, 'is_addon']].sum()),
        # BIẾN MỤC TIÊU Y: Chi tiêu cho sản phẩm phụ / quà kèm
        addon_spend=('TotalPrice', lambda s: s[df.loc[s.index, 'is_addon']].sum())
    ).reset_index()
    
    # Đặc trưng thời gian và địa lý
    invoice_df['hour_of_day'] = invoice_df['invoice_date'].dt.hour
    invoice_df['day_of_week'] = invoice_df['invoice_date'].dt.day_of_week if hasattr(invoice_df['invoice_date'].dt, 'day_of_week') else invoice_df['invoice_date'].dt.dayofweek
    invoice_df['is_uk'] = (invoice_df['country'] == 'United Kingdom').astype(int)
    
    # Chỉ báo nhị phân: Có mua add-on hay không
    invoice_df['has_addon'] = (invoice_df['addon_spend'] > 0).astype(int)
    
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


def prepare_datasets(invoice_df: pd.DataFrame, random_state: int = 42):
    """
    Phân chia Train (70%) / Validation (15%) / Test (15%) phân tầng theo has_addon.
    Chuẩn hóa StandardScaler chỉ học trên tập Train.
    """
    continuous_features = ['main_spend', 'main_quantity', 'hour_of_day', 'day_of_week']
    binary_features = ['is_uk']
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
            index=df_in.index
        )
        return pd.concat([scaled_cont, df_in[binary_features]], axis=1)
    
    X_train_scaled = transform_df(X_train)
    X_val_scaled = transform_df(X_val)
    X_test_scaled = transform_df(X_test)
    
    print(f"[DATA SPLIT] Train: {len(X_train):,} | Val: {len(X_val):,} | Test: {len(X_test):,}")
    return {
        'X_train': X_train_scaled, 'y_train': y_train,
        'X_val': X_val_scaled, 'y_val': y_val,
        'X_test': X_test_scaled, 'y_test': y_test,
        'scaler': scaler,
        'features': all_features,
        'continuous_features': continuous_features
    }
