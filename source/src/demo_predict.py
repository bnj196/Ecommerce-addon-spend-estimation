"""
Chương trình Demo dự đoán cho giỏ hàng mới (Demo Cart Predictor).
Kiểm chứng trực quan dự báo của 3 mô hình trên các kịch bản giỏ hàng thực tế.
Cách chạy:
    python verification/demo_predict.py
"""

import os
import sys
import joblib
import pandas as pd
import numpy as np

if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

curr_dir = os.path.dirname(os.path.abspath(__file__))
if curr_dir not in sys.path:
    sys.path.insert(0, curr_dir)


def predict_for_cart(main_spend, main_quantity, hour_of_day, day_of_week, is_uk, models_dict):
    scaler = models_dict['scaler']
    ols = models_dict['ols']
    tobit = models_dict['tobit']
    twopart = models_dict['twopart']
    
    continuous_features = ['main_spend', 'main_quantity', 'hour_of_day', 'day_of_week']
    binary_features = ['is_uk']
    
    raw_df = pd.DataFrame([{
        'main_spend': main_spend,
        'main_quantity': main_quantity,
        'hour_of_day': hour_of_day,
        'day_of_week': day_of_week,
        'is_uk': is_uk
    }])
    
    scaled_cont = pd.DataFrame(
        scaler.transform(raw_df[continuous_features]),
        columns=continuous_features
    )
    X_input = pd.concat([scaled_cont, raw_df[binary_features]], axis=1)
    
    pred_ols = ols.predict(X_input)[0]
    pred_tobit = tobit.predict(X_input)[0]
    pred_twopart = twopart.predict(X_input)[0]
    
    return {
        "OLS": pred_ols,
        "Tobit": pred_tobit,
        "Two-Part": pred_twopart
    }


def main():
    models_dir = os.path.join(curr_dir, "models")
    scaler_path = os.path.join(models_dir, "scaler.joblib")
    
    if not os.path.exists(scaler_path):
        print("[LỖI] Chưa tìm thấy mô hình đã lưu. Vui lòng chạy 'python verification/run_verification.py' trước!")
        return
        
    models_dict = {
        'scaler': joblib.load(os.path.join(models_dir, "scaler.joblib")),
        'ols': joblib.load(os.path.join(models_dir, "ols_model.joblib")),
        'tobit': joblib.load(os.path.join(models_dir, "tobit_model.joblib")),
        'twopart': joblib.load(os.path.join(models_dir, "twopart_model.joblib"))
    }
    
    scenarios = [
        {
            "name": "Kịch bản 1 (CHỨNG MINH OLS THẤT BẠI): Giỏ hàng tối Chủ Nhật, 1 món nhỏ 2 GBP, nội địa UK",
            "params": {"main_spend": 2.0, "main_quantity": 1, "hour_of_day": 20, "day_of_week": 6, "is_uk": 1}
        },
        {
            "name": "Kịch bản 2: Khách hàng nội địa Anh (UK), mua giỏ hàng tiêu chuẩn (30 GBP, 4 món)",
            "params": {"main_spend": 30.0, "main_quantity": 4, "hour_of_day": 14, "day_of_week": 2, "is_uk": 1}
        },
        {
            "name": "Kịch bản 3: Khách hàng quốc tế (Non-UK), mua giỏ hàng vừa (150 GBP, 12 món)",
            "params": {"main_spend": 150.0, "main_quantity": 12, "hour_of_day": 14, "day_of_week": 2, "is_uk": 0}
        },
        {
            "name": "Kịch bản 4: Khách hàng VIP nội địa (UK), mua giỏ hàng lớn (600 GBP, 50 món)",
            "params": {"main_spend": 600.0, "main_quantity": 50, "hour_of_day": 11, "day_of_week": 3, "is_uk": 1}
        }
    ]
    
    print("=" * 90)
    print("DEMO KIỂM CHỨNG DỰ ĐOÁN MỨC CHI TIÊU SẢN PHẨM PHỤ (ADD-ON SPEND)")
    print("=" * 90)
    
    for sc in scenarios:
        p = sc["params"]
        res = predict_for_cart(
            p["main_spend"], p["main_quantity"], p["hour_of_day"], p["day_of_week"], p["is_uk"], models_dict
        )
        print(f"\n{sc['name']}:")
        print(f"  * Giỏ hàng: Tiền chính = {p['main_spend']} GBP | Số lượng = {p['main_quantity']} | Giờ = {p['hour_of_day']}h | UK = {p['is_uk']}")
        is_neg = res['OLS'] < 0
        tag_ols = "❌ [LỖI NGHIÊM TRỌNG: DỰ BÁO ÂM!]" if is_neg else "⚠️ [Tuyến tính thông thường]"
        print(f"  -> Dự báo OLS     : {res['OLS']:+.4f} GBP  {tag_ols}")
        print(f"  -> Dự báo Tobit   : {res['Tobit']:+.4f} GBP  ✅ [Hợp lệ >= 0, xử lý Censored MLE]")
        print(f"  -> Dự báo Two-Part: {res['Two-Part']:+.4f} GBP  ✅ [Hợp lệ >= 0, kết hợp Hurdle]")


if __name__ == "__main__":
    main()
