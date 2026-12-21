"""
Script chính chạy quy trình Kiểm chứng thực nghiệm (Verification Pipeline).
Chạy:
    python verification/run_verification.py
"""

import os
import sys
import time
import joblib
import pandas as pd

# UTF-8 cho Windows console
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

# Thêm đường dẫn hiện tại vào sys.path
curr_dir = os.path.dirname(os.path.abspath(__file__))
if curr_dir not in sys.path:
    sys.path.insert(0, curr_dir)

from data_loader import load_and_preprocess_raw, aggregate_to_invoices, prepare_datasets
from baseline_ols import BaselineOLS
from tobit_model import TobitModel
from twopart_model import TwoPartModel
from evaluate import calculate_metrics, plot_distributions


def run_pipeline():
    start_time = time.time()
    base_dir = os.path.dirname(curr_dir)
    root_dir = os.path.dirname(base_dir)
    csv_file = os.path.join(root_dir, "online_retail_II.csv")
    if not os.path.exists(csv_file):
        csv_file = os.path.join(base_dir, "online_retail_II.csv")
    
    results_dir = os.path.join(curr_dir, "results")
    models_dir = os.path.join(curr_dir, "models")
    os.makedirs(results_dir, exist_ok=True)
    os.makedirs(models_dir, exist_ok=True)
    
    print("=" * 85)
    print("CHƯƠNG TRÌNH KIỂM CHỨNG ĐỀ TÀI ML16 - ĐỒ ÁN CƠ SỞ NGÀNH KHMT")
    print("ĐỀ TÀI: ƯỚC LƯỢNG MỨC CHI TIÊU CHO SẢN PHẨM KÈM (ADD-ON ITEMS)")
    print("=" * 85)
    
    # 1. TẢI VÀ TIỀN XỬ LÝ DỮ LIỆU
    df_raw = load_and_preprocess_raw(csv_file)
    invoice_df = aggregate_to_invoices(df_raw)
    
    # Lưu bảng dữ liệu giỏ hàng để kiểm tra
    invoice_df.head(500).to_csv(os.path.join(results_dir, "invoice_sample.csv"), index=False)
    
    # 2. PHÂN CHIA TRAIN / VAL / TEST (CHỐNG RÒ RỈ DỮ LIỆU)
    data = prepare_datasets(invoice_df, random_state=42)
    X_train, y_train = data['X_train'], data['y_train']
    X_test, y_test = data['X_test'], data['y_test']
    scaler = data['scaler']
    
    # Lưu scaler
    joblib.dump(scaler, os.path.join(models_dir, "scaler.joblib"))
    
    # 3. HUẤN LUYỆN 3 MÔ HÌNH
    print("\n" + "=" * 85)
    print("[TRAINING] Bắt đầu huấn luyện 3 mô hình trên tập Train (70%)...")
    print("=" * 85)
    
    # Mô hình 1: Baseline OLS
    print("\n1. Đang huấn luyện Baseline OLS (Linear Regression)...")
    ols = BaselineOLS().fit(X_train, y_train)
    joblib.dump(ols, os.path.join(models_dir, "ols_model.joblib"))
    print(f"   -> OLS Intercept: {ols.intercept_:.4f}")
    print(f"   -> OLS Coefficients: {ols.coef_}")
    
    # Mô hình 2: Tobit Model (MLE)
    print("\n2. Đang huấn luyện Tobit Type I (MLE qua Scipy Optimize)...")
    tobit = TobitModel().fit(X_train, y_train)
    joblib.dump(tobit, os.path.join(models_dir, "tobit_model.joblib"))
    print(f"   -> Tobit Intercept: {tobit.intercept_:.4f}")
    print(f"   -> Tobit Beta: {tobit.coef_}")
    print(f"   -> Tobit Sigma: {tobit.sigma_:.4f}")
    
    # Mô hình 3: Two-Part Hurdle Model
    print("\n3. Đang huấn luyện Two-Part Hurdle Model...")
    twopart = TwoPartModel().fit(X_train, y_train)
    joblib.dump(twopart, os.path.join(models_dir, "twopart_model.joblib"))
    print(f"   -> Duan's Smearing Factor: {twopart.smearing_factor_:.4f}")
    
    # 4. ĐÁNH GIÁ TRÊN TẬP TEST ĐỘC LẬP (15%)
    print("\n" + "=" * 85)
    print("[EVALUATION] Đánh giá đối chứng trên tập Test độc lập (15%)...")
    print("=" * 85)
    
    preds_dict = {
        "Baseline OLS": ols.predict(X_test),
        "Tobit Model (MLE)": tobit.predict(X_test),
        "Two-Part Hurdle Model": twopart.predict(X_test)
    }
    
    results_list = []
    for name, preds in preds_dict.items():
        metrics = calculate_metrics(y_test, preds, name)
        results_list.append(metrics)
        
    df_results = pd.DataFrame(results_list)
    
    # Lưu file kết quả
    csv_results_path = os.path.join(results_dir, "verification_benchmark.csv")
    df_results.to_csv(csv_results_path, index=False, encoding='utf-8-sig')
    print(f"\n[KẾT QUẢ ĐỐI CHỨNG ĐÃ LƯU TẠI: {csv_results_path}]")
    print(df_results.to_string(index=False))
    
    # 5. VẼ BIỂU ĐỒ PHÂN BỐ
    plot_path = os.path.join(results_dir, "verification_comparison.png")
    plot_distributions(y_test, preds_dict, plot_path)
    
    elapsed = time.time() - start_time
    print(f"\n[HOÀN TẤT] Tổng thời gian thực hiện: {elapsed:.2f} giây.")


if __name__ == "__main__":
    run_pipeline()
