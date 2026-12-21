"""
Chương trình chính (Entrypoint): Huấn luyện toàn bộ Pipeline, Đánh giá và Lưu trữ Mô hình.
Cách chạy:
    python train.py
"""

import os
import sys
import time

# Thiết lập UTF-8 output cho console Windows
if sys.platform == 'win32':
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace')

import joblib
import pandas as pd
from src.data_loader import load_and_preprocess_raw, aggregate_to_invoices, prepare_train_val_test
from src.baseline_ols import BaselineOLS
from src.tobit_model import TobitModel
from src.twopart_model import TwoPartModel
from src.evaluate import calculate_metrics, plot_comparison_distributions


def main():
    start_time = time.time()
    base_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.dirname(base_dir)
    csv_file = os.path.join(root_dir, "online_retail_II.csv")
    if not os.path.exists(csv_file):
        csv_file = os.path.join(base_dir, "online_retail_II.csv")
    models_dir = os.path.join(base_dir, "models")
    results_dir = os.path.join(root_dir, "results") if os.path.isdir(os.path.join(root_dir, "results")) else os.path.join(base_dir, "results")
    
    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(results_dir, exist_ok=True)
    
    print("=" * 80)
    print("DỰ ÁN ĐỒ ÁN CƠ SỞ: ƯỚC LƯỢNG MỨC CHI TIÊU ADD-ON BẰNG TOBIT & TWO-PART MODEL")
    print("=" * 80)
    
    # 1. TẢI VÀ TIỀN XỬ LÝ DỮ LIỆU
    df_raw = load_and_preprocess_raw(csv_file)
    invoice_df = aggregate_to_invoices(df_raw)
    
    # Lưu bảng dữ liệu tổng hợp hóa đơn để dùng cho demo hoặc phân tích sâu
    agg_path = os.path.join(results_dir, "invoice_aggregated.csv")
    invoice_df.head(1000).to_csv(agg_path, index=False)
    print(f"[DATA] Đã lưu mẫu dữ liệu hóa đơn tổng hợp tại: {agg_path}")
    
    # 2. CHIA TẬP TRAIN / VAL / TEST (KHÔNG RÒ RỈ DỮ LIỆU)
    splits = prepare_train_val_test(invoice_df, random_state=42)
    X_train, y_train = splits['X_train'], splits['y_train']
    X_test, y_test = splits['X_test'], splits['y_test']
    scaler = splits['scaler']
    
    # Lưu bộ chuẩn hóa scaler
    joblib.dump(scaler, os.path.join(models_dir, "scaler.joblib"))
    
    # 3. HUẤN LUYỆN 3 MÔ HÌNH
    print("\n" + "=" * 80)
    print("BƯỚC 2: HUẤN LUYỆN CÁC MÔ HÌNH")
    print("=" * 80)
    
    # Mô hình 1: Baseline OLS
    print("[1/3] Đang huấn luyện Baseline OLS...")
    ols = BaselineOLS()
    ols.fit(X_train, y_train)
    joblib.dump(ols, os.path.join(models_dir, "ols_model.joblib"))
    
    # Mô hình 2: Tobit Model (MLE)
    print("[2/3] Đang huấn luyện Tobit Model (Tối ưu hóa Likelihood qua Scipy L-BFGS-B)...")
    tobit = TobitModel()
    tobit.fit(X_train, y_train)
    joblib.dump(tobit, os.path.join(models_dir, "tobit_model.joblib"))
    print(f"      => Tobit Params: Sigma = {tobit.sigma_:.4f}, Intercept = {tobit.intercept_:.4f}")
    
    # Mô hình 3: Two-Part Hurdle Model
    print("[3/3] Đang huấn luyện Two-Part Hurdle Model (Logistic + Truncated Ridge)...")
    twopart = TwoPartModel(classifier_c=1.0, regressor_alpha=1.0)
    twopart.fit(X_train, y_train)
    joblib.dump(twopart, os.path.join(models_dir, "twopart_model.joblib"))
    print(f"      => Two-Part Smearing Factor = {twopart.smearing_factor_:.4f}")
    
    # 4. ĐÁNH GIÁ TRÊN TẬP TEST ĐỘC LẬP
    print("\n" + "=" * 80)
    print("BƯỚC 3: ĐÁNH GIÁ ĐỐI CHỨNG TRÊN TẬP TEST ĐỘC LẬP (OUT-OF-SAMPLE TEST)")
    print("=" * 80)
    
    preds_dict = {
        "Baseline OLS": ols.predict(X_test),
        "Tobit Model (MLE)": tobit.predict(X_test),
        "Two-Part Hurdle Model": twopart.predict(X_test)
    }
    
    metrics_list = []
    for model_name, y_pred in preds_dict.items():
        m = calculate_metrics(y_test, y_pred, model_name)
        metrics_list.append(m)
        
    metrics_df = pd.DataFrame(metrics_list)
    results_csv = os.path.join(results_dir, "benchmark_results.csv")
    metrics_df.to_csv(results_csv, index=False)
    
    print("\nBẢNG KẾT QUẢ ĐỐI CHỨNG CÁC MÔ HÌNH:")
    print(metrics_df.to_string(index=False))
    
    # 5. VẼ VÀ XUẤT BIỂU ĐỒ SO SÁNH
    chart_path = os.path.join(results_dir, "models_comparison_distributions.png")
    plot_comparison_distributions(y_test, preds_dict, chart_path)
    
    elapsed = time.time() - start_time
    print("\n" + "=" * 80)
    print(f"HOÀN TẤT HUẤN LUYỆN VÀ ĐÁNH GIÁ TRONG {elapsed:.1f} GIÂY!")
    print(f"Mô hình đã được lưu tại: {models_dir}")
    print(f"Bảng kết quả & Biểu đồ lưu tại: {results_dir}")
    print("=" * 80)


if __name__ == "__main__":
    main()
