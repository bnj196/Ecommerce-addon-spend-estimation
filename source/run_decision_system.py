"""
Pipeline Hoàn thiện Tài liệu 4: Mở rộng Đặc trưng & Hệ thống Gợi ý Ra quyết định.
Cách chạy:
    python run_decision_system.py
"""

from __future__ import annotations

import io
import os
import sys
import time

import joblib
import pandas as pd

if sys.platform == "win32":
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

from src.analytics_and_reporting import (
    build_driver_ranking_table,
    build_persona_comparison,
    compute_q75_threshold,
    plot_driver_tornado,
    plot_segment_heatmap,
    run_what_if_simulation,
)
from src.baseline_ols import BaselineOLS
from src.data_loader import aggregate_to_invoices, load_and_preprocess_raw, prepare_datasets
from src.decision_system import DecisionSystem
from src.evaluate import calculate_metrics
from src.tobit_model import TobitModel
from src.twopart_model import TwoPartModel


def main() -> None:
    start_time = time.time()
    base_dir = os.path.dirname(os.path.abspath(__file__))
    root_dir = os.path.dirname(base_dir)
    csv_file = os.path.join(root_dir, "online_retail_II.csv")
    if not os.path.exists(csv_file):
        csv_file = os.path.join(base_dir, "online_retail_II.csv")
    models_dir = os.path.join(base_dir, "models", "expanded")
    results_dir = os.path.join(root_dir, "results") if os.path.isdir(os.path.join(root_dir, "results")) else os.path.join(base_dir, "results")

    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(results_dir, exist_ok=True)

    print("=" * 85)
    print("HỆ THỐNG PHÂN TÍCH YẾU TỐ QUYẾT ĐỊNH & GỢI Ý RA QUYẾT ĐỊNH (TÀI LIỆU 4)")
    print("=" * 85)

    # 1. Tải & trích xuất 4 nhóm đặc trưng mở rộng (No Data Leakage)
    df_raw = load_and_preprocess_raw(csv_file)
    invoice_df = aggregate_to_invoices(df_raw, include_expanded=True)
    data = prepare_datasets(invoice_df, random_state=42, feature_mode="expanded")

    X_train, y_train = data["X_train"], data["y_train"]
    X_test, y_test = data["X_test"], data["y_test"]
    scaler = data["scaler"]
    features = data["features"]

    joblib.dump(scaler, os.path.join(models_dir, "scaler.joblib"))

    # 2. Huấn luyện 3 mô hình trên bộ đặc trưng mở rộng
    print("\n[TRAINING] Huấn luyện OLS, Tobit, Two-Part trên bộ đặc trưng mở rộng...")
    ols = BaselineOLS().fit(X_train, y_train)
    tobit = TobitModel().fit(X_train, y_train)
    twopart = TwoPartModel(ridge_alpha=1.0).fit(X_train, y_train)

    joblib.dump(ols, os.path.join(models_dir, "ols_model.joblib"))
    joblib.dump(tobit, os.path.join(models_dir, "tobit_model.joblib"))
    joblib.dump(twopart, os.path.join(models_dir, "twopart_model.joblib"))

    # 3. Đánh giá Benchmark trên tập Test
    preds = {
        "Baseline OLS": ols.predict(X_test),
        "Tobit Model (MLE)": tobit.predict(X_test),
        "Two-Part Hurdle Model": twopart.predict(X_test),
    }
    bench_df = pd.DataFrame([calculate_metrics(y_test, p, n) for n, p in preds.items()])
    bench_path = os.path.join(results_dir, "expanded_benchmark.csv")
    bench_df.to_csv(bench_path, index=False, encoding="utf-8-sig")
    print("\n[BENCHMARK - BỘ ĐẶC TRƯNG MỞ RỘNG]")
    print(bench_df.to_string(index=False))

    # 4. Bảng xếp hạng yếu tố quyết định (Driver Ranking Table)
    print("\n[ANALYTICS] Phân tích yếu tố quyết định & hiệu ứng biên...")
    driver_df = build_driver_ranking_table(tobit, twopart, X_train, y_train, features)
    driver_path = os.path.join(results_dir, "driver_ranking.csv")
    driver_df.to_csv(driver_path, index=False, encoding="utf-8-sig")
    print("\n[TOP 10 YẾU TỐ QUYẾT ĐỊNH MẠNH NHẤT]")
    cols_show = ["feature", "marginal_effect_gbp", "p_value", "significant_p05", "odds_ratio", "pct_effect_if_buy"]
    print(driver_df[cols_show].head(10).to_string(index=False))

    # 5. Bảng chân dung khách hàng (Persona Comparison)
    q75_thresh = compute_q75_threshold(y_train)
    persona_df = build_persona_comparison(data["X_test_raw"], y_test, q75_thresh)
    persona_path = os.path.join(results_dir, "persona_comparison.csv")
    persona_df.to_csv(persona_path, index=False, encoding="utf-8-sig")
    print(f"\n[PERSONA] Ngưỡng nhóm Mua nhiều (Q75 trên Y>0): {q75_thresh:.2f} GBP")
    print(persona_df[["feature", "mean_non_buyer_Y0", "mean_high_buyer_top25", "ratio_high_to_zero"]].head(10).to_string(index=False))

    # 6. Xuất biểu đồ trực quan
    plot_driver_tornado(driver_df, os.path.join(results_dir, "driver_tornado.png"))
    plot_segment_heatmap(invoice_df, os.path.join(results_dir, "segment_heatmap.png"))

    # 7. Hệ thống gợi ý Ma trận 4 ô trên tập Test
    decision_sys = DecisionSystem.from_training_data(twopart, X_train, y_train)
    joblib.dump(decision_sys, os.path.join(models_dir, "decision_system.joblib"))
    scored_test = decision_sys.score_and_recommend(X_test)
    scored_test["actual_addon_gbp"] = y_test.values
    matrix_path = os.path.join(results_dir, "test_decision_matrix.csv")
    scored_test.head(1000).to_csv(matrix_path, index=False, encoding="utf-8-sig")

    print(
        f"\n[DECISION SYSTEM] Ngưỡng P_threshold={decision_sys.p_threshold:.3f} | "
        f"Amt_threshold (Q75)={decision_sys.amt_threshold:.2f} GBP"
    )
    cell_summary = (
        scored_test.groupby("segment_label")
        .agg(
            so_don=("P_buy", "count"),
            p_buy_tb=("P_buy", "mean"),
            e_amt_tb=("E_amt_gbp", "mean"),
            actual_addon_tb=("actual_addon_gbp", "mean"),
        )
        .reset_index()
    )
    print(cell_summary.to_string(index=False))

    # 8. Mô phỏng What-if
    what_if_df = run_what_if_simulation(
        decision_sys,
        data["X_test_raw"],
        scaler,
        data["continuous_features"],
        data["binary_features"],
    )
    what_if_path = os.path.join(results_dir, "what_if_simulation.csv")
    what_if_df.to_csv(what_if_path, index=False, encoding="utf-8-sig")
    print("\n[WHAT-IF SIMULATION TRÊN TẬP TEST]")
    print(what_if_df.to_string(index=False))

    elapsed = time.time() - start_time
    print(f"\n[HOÀN TẤT] Toàn bộ pipeline Tài liệu 4 chạy xong sau {elapsed:.2f} giây.")


if __name__ == "__main__":
    main()
