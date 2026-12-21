"""
Mô-đun Demo: Nhận thông tin của một giỏ hàng mới và dự đoán mức chi tiêu sản phẩm kèm (Add-on Spend).
Cách chạy:
    python predict_demo.py
"""

import os
import sys

# Thiết lập UTF-8 output cho console Windows
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

import joblib
import pandas as pd


def predict_single_invoice(main_spend: float, main_quantity: int, 
                           hour_of_day: int, day_of_week: int, is_uk: int = 1):
    """
    Dự báo mức chi tiêu Add-on dự kiến từ 3 mô hình.
    """
    base_dir = os.path.dirname(os.path.abspath(__file__))
    src_dir = os.path.join(base_dir, "src")
    if src_dir not in sys.path:
        sys.path.insert(0, src_dir)
    models_dir = os.path.join(base_dir, "models")
    
    scaler_path = os.path.join(models_dir, "scaler.joblib")
    if not os.path.exists(scaler_path):
        raise FileNotFoundError("Chưa tìm thấy mô hình đã lưu. Hãy chạy 'python train.py' trước!")
        
    scaler = joblib.load(scaler_path)
    ols = joblib.load(os.path.join(models_dir, "ols_model.joblib"))
    tobit = joblib.load(os.path.join(models_dir, "tobit_model.joblib"))
    twopart = joblib.load(os.path.join(models_dir, "twopart_model.joblib"))
    
    # Tạo DataFrame cho quan sát mới (chỉ chuẩn hóa 4 biến liên tục, giữ nguyên biến nhị phân is_uk)
    continuous_features = ['main_spend', 'main_quantity', 'hour_of_day', 'day_of_week']
    binary_features = ['is_uk']
    new_data = pd.DataFrame(
        [[main_spend, main_quantity, hour_of_day, day_of_week, is_uk]],
        columns=continuous_features + binary_features,
    )
    scaled_cont = pd.DataFrame(
        scaler.transform(new_data[continuous_features]),
        columns=continuous_features,
    )
    new_data_scaled = pd.concat([scaled_cont, new_data[binary_features]], axis=1)
    
    # Dự báo từ các mô hình
    pred_ols = ols.predict(new_data_scaled)[0]
    pred_tobit = tobit.predict(new_data_scaled)[0]
    pred_twopart = twopart.predict(new_data_scaled)[0]
    prob_buy_twopart = twopart.predict_proba_positive(new_data_scaled)[0]
    
    print("-" * 65)
    print("THÔNG TIN GIỎ HÀNG KIỂM THỬ (SAMPLE CART):")
    print(f"  • Tiền hàng chính (Main spend):        {main_spend:,.2f} GBP")
    print(f"  • Số lượng sản phẩm chính (Main qty):  {main_quantity} món")
    print(f"  • Khung giờ mua hàng (Hour):           {hour_of_day}:00")
    print(f"  • Thứ trong tuần (Day of week):        Thứ {day_of_week + 2 if day_of_week < 6 else 'Chủ Nhật'}")
    print(f"  • Khách hàng nội địa Anh (UK):         {'Có' if is_uk else 'Không'}")
    print("-" * 65)
    print("KẾT QUẢ DỰ BÁO CHI TIÊU CHO SẢN PHẨM KÈM (ADD-ON SPEND):")
    print(f"  [1] Baseline OLS:           {pred_ols:,.2f} GBP {'(CẢNH BÁO: BỊ ÂM VÔ LÝ!)' if pred_ols < 0 else ''}")
    print(f"  [2] Tobit Model (MLE):      {pred_tobit:,.2f} GBP")
    print(f"  [3] Two-Part Hurdle Model:  {pred_twopart:,.2f} GBP")
    print(f"      -> Xác suất khách sẽ mua kèm: {prob_buy_twopart*100:.1f}%")
    print("-" * 65)


if __name__ == "__main__":
    print("DEMO TRẢI NGHIỆM DỰ BÁO GIỎ HÀNG:")
    # Tình huống 1: Giỏ hàng nhỏ, giá trị thấp -> OLS dễ bị âm
    print("\n>>> TÌNH HUỐNG 1: ĐƠN HÀNG NHỎ, MUA VÀO ĐÊM MUỘN")
    predict_single_invoice(main_spend=8.50, main_quantity=1, hour_of_day=22, day_of_week=1, is_uk=1)
    
    # Tình huống 2: Giỏ hàng lớn, mua ban ngày -> Khách có nhu cầu gói quà cao
    print("\n>>> TÌNH HUỐNG 2: ĐƠN HÀNG LỚN, MUA BAN NGÀY (CÓ NHU CẦU QUÀ TẶNG CAO)")
    predict_single_invoice(main_spend=250.00, main_quantity=35, hour_of_day=14, day_of_week=4, is_uk=1)
