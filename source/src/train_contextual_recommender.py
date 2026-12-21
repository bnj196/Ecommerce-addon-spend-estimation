"""
Huấn luyện Mô hình AI Gợi ý Sản phẩm Mua kèm theo Ngữ cảnh (Contextual Cross-Sell Recommender).
THAY THẾ HOÀN TOÀN Rule-base (if/else) bằng Học máy (Multi-Label L2 Logistic Regression).

Ý tưởng:
    Với mỗi sản phẩm Add-on thực thụ j (loại bỏ phí vận chuyển POST/C2/DOT và các mã nhiễu regex),
    mô hình học xác suất có điều kiện theo ngữ cảnh:
        P(Khách mua kèm SKU j | X_context) = sigmoid(w_j^T * X_context + b_j)
    trong đó X_context gồm 22 đặc trưng:
        - Giỏ hàng chính: main_spend, main_quantity, n_unique_items, avg_item_price, max_item_price, cat_*
        - Thời gian: hour_of_day, day_of_week, month, is_peak_season
        - Địa lý: is_uk, country_Germany, country_France, country_EIRE, country_Other
        - Lịch sử RFM động: is_returning, prior_orders, prior_avg_spend, recency_days

Đánh giá trên tập Test (20% giữ riêng, không rò rỉ dữ liệu):
    - ROC-AUC trung bình (Mean AUC)
    - Hit@3 & Hit@5 (tỷ lệ gợi ý đúng ít nhất 1 món khách thực sự mua trong top 3 / top 5)

Chạy:
    .venv\\Scripts\\python.exe src/train_contextual_recommender.py
"""

import os
import sys

if sys.platform == "win32":
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

# Cho phép import src.* khi chạy trực tiếp
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from src.data_loader import (
    EXPANDED_BINARY,
    EXPANDED_CONTINUOUS,
    aggregate_to_invoices,
    load_and_preprocess_raw,
)

# Loại bỏ phí vận chuyển / phụ phí và các mã nhiễu regex để chỉ gợi ý hàng hóa mua kèm thực sự
EXCLUDE_CODES = {
    "POST", "C2", "DOT", "23444",          # Phí vận chuyển / bưu chính
    "23099", "85168B", "85168A", "21347",  # Nhiễu từ khóa 'carriage'
    "84596I",                              # Nhiễu từ khóa 'wrap'
}

TOP_K_SKUS = 20
FEATURE_COLS = EXPANDED_CONTINUOUS + EXPANDED_BINARY


def main():
    base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    root_dir = os.path.dirname(base_dir)
    csv_path = os.path.join(root_dir, "online_retail_II.csv")
    if not os.path.exists(csv_path):
        csv_path = os.path.join(base_dir, "online_retail_II.csv")
    models_dir = os.path.join(base_dir, "models", "expanded")
    results_dir = os.path.join(root_dir, "results") if os.path.isdir(os.path.join(root_dir, "results")) else os.path.join(base_dir, "results")
    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(results_dir, exist_ok=True)

    df_raw = load_and_preprocess_raw(csv_path)
    df_raw["StockCode"] = df_raw["StockCode"].astype(str).str.strip()

    # 1. Chọn TOP_K_SKUS sản phẩm Add-on thực thụ phổ biến nhất (học hoàn toàn từ dữ liệu)
    addon_rows = df_raw[df_raw["is_addon"] & (~df_raw["StockCode"].isin(EXCLUDE_CODES))].copy()
    sku_counts = addon_rows.groupby("StockCode")["Invoice"].nunique().sort_values(ascending=False)
    target_skus = list(sku_counts.head(TOP_K_SKUS).index)

    sku_meta = (
        addon_rows[addon_rows["StockCode"].isin(target_skus)]
        .groupby("StockCode")
        .agg(
            description=("Description", lambda s: s.mode().iat[0] if not s.mode().empty else ""),
            price=("Price", "median"),
            orders=("Invoice", "nunique"),
        )
        .to_dict(orient="index")
    )

    print(f"[CTX-ML] Đã chọn {len(target_skus)} sản phẩm Add-on mục tiêu từ dữ liệu thực.")

    # 2. Tạo bảng đặc trưng cấp độ hóa đơn (22 đặc trưng ngữ cảnh)
    inv_df = aggregate_to_invoices(df_raw, include_expanded=True)
    inv_ids = inv_df["Invoice"].astype(str).values

    # 3. Tạo ma trận nhãn nhị phân Y (n_invoices x TOP_K_SKUS)
    addon_target = addon_rows[addon_rows["StockCode"].isin(target_skus)][["Invoice", "StockCode"]].drop_duplicates()
    addon_target["Invoice"] = addon_target["Invoice"].astype(str)
    pivot = (
        addon_target.assign(val=1)
        .pivot_table(index="Invoice", columns="StockCode", values="val", fill_value=0)
        .reindex(index=inv_ids, columns=target_skus, fill_value=0)
    )
    Y = pivot.values.astype(np.int32)
    X_raw = inv_df[FEATURE_COLS].fillna(0.0).copy()
    has_any_target = (Y.sum(axis=1) > 0).astype(int)

    # 4. Chia Train (80%) / Test (20%) phân tầng để chống rò rỉ dữ liệu
    idx_train, idx_test = train_test_split(
        np.arange(len(inv_df)),
        test_size=0.20,
        random_state=42,
        stratify=has_any_target,
    )

    scaler = StandardScaler()
    X_train_s = X_raw.iloc[idx_train].copy()
    X_test_s = X_raw.iloc[idx_test].copy()
    X_train_s[EXPANDED_CONTINUOUS] = scaler.fit_transform(X_train_s[EXPANDED_CONTINUOUS])
    X_test_s[EXPANDED_CONTINUOUS] = scaler.transform(X_test_s[EXPANDED_CONTINUOUS])

    Y_train, Y_test = Y[idx_train], Y[idx_test]

    # 5. Huấn luyện 20 bộ phân loại L2 Logistic Regression theo ngữ cảnh
    classifiers = {}
    metrics_rows = []
    prob_matrix_test = np.zeros((len(idx_test), len(target_skus)), dtype=np.float64)

    print("[CTX-ML] Đang huấn luyện Multi-Label L2 Logistic Regression trên 22 đặc trưng ngữ cảnh...")
    for j, sku in enumerate(target_skus):
        clf = LogisticRegression(C=0.5, max_iter=500, random_state=42)
        clf.fit(X_train_s, Y_train[:, j])
        probs = clf.predict_proba(X_test_s)[:, 1]
        prob_matrix_test[:, j] = probs
        auc = roc_auc_score(Y_test[:, j], probs) if Y_test[:, j].sum() > 0 else np.nan
        classifiers[sku] = clf
        metrics_rows.append({
            "stockCode": sku,
            "description": sku_meta[sku]["description"],
            "train_pos": int(Y_train[:, j].sum()),
            "test_pos": int(Y_test[:, j].sum()),
            "base_rate_pct": round(float(Y_train[:, j].mean() * 100), 3),
            "test_roc_auc": round(float(auc), 4) if not np.isnan(auc) else None,
        })

    metrics_df = pd.DataFrame(metrics_rows)
    mean_auc = float(metrics_df["test_roc_auc"].dropna().mean())

    # 6. Tính Hit@3 và Hit@5 trên các hóa đơn có mua kèm trong tập Test
    pos_mask = Y_test.sum(axis=1) > 0
    Y_pos = Y_test[pos_mask]
    P_pos = prob_matrix_test[pos_mask]
    top5_idx = np.argsort(-P_pos, axis=1)[:, :5]

    hit3 = np.mean([Y_pos[i, top5_idx[i, :3]].sum() > 0 for i in range(len(Y_pos))])
    hit5 = np.mean([Y_pos[i, top5_idx[i, :5]].sum() > 0 for i in range(len(Y_pos))])

    print(f"[CTX-ML] KẾT QUẢ TRÊN TẬP TEST ({pos_mask.sum():,} giỏ hàng có mua kèm):")
    print(f"         • Mean ROC-AUC : {mean_auc:.4f}")
    print(f"         • Hit@3        : {hit3 * 100:.2f}%")
    print(f"         • Hit@5        : {hit5 * 100:.2f}%")

    # 7. Lưu model và metrics
    artifact = {
        "model_type": "Multi-Label L2 Logistic Regression (Contextual Add-on Recommender)",
        "continuous_cols": EXPANDED_CONTINUOUS,
        "binary_cols": EXPANDED_BINARY,
        "feature_cols": FEATURE_COLS,
        "scaler": scaler,
        "target_skus": target_skus,
        "sku_meta": sku_meta,
        "classifiers": classifiers,
        "metrics": {
            "mean_roc_auc": round(mean_auc, 4),
            "hit_at_3": round(float(hit3), 4),
            "hit_at_5": round(float(hit5), 4),
            "n_train": int(len(idx_train)),
            "n_test": int(len(idx_test)),
            "n_test_pos": int(pos_mask.sum()),
        },
    }

    out_model = os.path.join(models_dir, "contextual_recommender.joblib")
    out_csv = os.path.join(results_dir, "contextual_recommender_metrics.csv")
    joblib.dump(artifact, out_model)
    metrics_df.to_csv(out_csv, index=False, encoding="utf-8-sig")

    print(f"[CTX-ML] Đã lưu model tại : {out_model}")
    print(f"[CTX-ML] Đã lưu báo cáo   : {out_csv}")


if __name__ == "__main__":
    main()
