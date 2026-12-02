"""
Mô-đun Đánh giá và Vẽ đồ thị so sánh (Evaluation & Plotting).
"""

import os
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import mean_absolute_error, mean_squared_error


def calculate_metrics(y_true: pd.Series, y_pred: np.ndarray, model_name: str) -> dict:
    mae = mean_absolute_error(y_true, y_pred)
    rmse = np.sqrt(mean_squared_error(y_true, y_pred))
    
    neg_count = int(np.sum(y_pred < 0))
    neg_pct = (neg_count / len(y_pred)) * 100
    min_val = float(np.min(y_pred))
    
    actual_rev = float(np.sum(y_true))
    pred_rev = float(np.sum(y_pred))
    rev_diff_pct = ((pred_rev - actual_rev) / actual_rev) * 100
    
    return {
        "Mô hình": model_name,
        "MAE (GBP)": round(mae, 4),
        "RMSE (GBP)": round(rmse, 4),
        "Số dự báo Âm (<0)": neg_count,
        "Tỷ lệ dự báo Âm": f"{neg_pct:.2f}%",
        "Giá trị nhỏ nhất (GBP)": round(min_val, 2),
        "Tổng doanh thu dự báo": round(pred_rev, 2),
        "Doanh thu thực tế": round(actual_rev, 2),
        "Chênh lệch doanh thu": f"{rev_diff_pct:+.2f}%"
    }


def plot_distributions(y_true: pd.Series, preds_dict: dict, save_path: str):
    """Vẽ biểu đồ phân bố dự báo của 3 mô hình so với thực tế."""
    plt.style.use('seaborn-v0_8-whitegrid' if 'seaborn-v0_8-whitegrid' in plt.style.available else 'default')
    fig, axes = plt.subplots(2, 2, figsize=(14, 10))
    axes = axes.flatten()
    
    # 1. Phân bố thực tế
    sns.histplot(y_true, bins=40, ax=axes[0], color='navy')
    axes[0].set_title("1. Phân bố Thực tế (Tập trung tại ngưỡng 0 GBP)", fontsize=12, fontweight='bold')
    axes[0].set_xlim(-15, 80)
    axes[0].set_xlabel("Mức chi tiêu Add-on (GBP)")
    axes[0].set_ylabel("Số lượng đơn")
    
    # 2. OLS Baseline
    ols_preds = preds_dict["Baseline OLS"]
    sns.histplot(ols_preds, bins=40, ax=axes[1], color='crimson')
    axes[1].axvline(0, color='black', linestyle='--', linewidth=2, label='Ngưỡng 0 GBP')
    axes[1].set_title("2. Baseline OLS (Bị tràn sang miền ÂM < 0)", fontsize=12, fontweight='bold')
    axes[1].set_xlim(-15, 80)
    axes[1].set_xlabel("Mức chi tiêu Add-on (GBP)")
    axes[1].set_ylabel("Số lượng đơn")
    axes[1].legend()
    
    # 3. Tobit Model
    tobit_preds = preds_dict["Tobit Model (MLE)"]
    sns.histplot(tobit_preds, bins=40, ax=axes[2], color='darkgreen')
    axes[2].axvline(0, color='black', linestyle='--', linewidth=2, label='Ngưỡng 0 GBP')
    axes[2].set_title("3. Tobit Model (Không bao giờ âm)", fontsize=12, fontweight='bold')
    axes[2].set_xlim(-15, 80)
    axes[2].set_xlabel("Mức chi tiêu Add-on (GBP)")
    axes[2].set_ylabel("Số lượng đơn")
    axes[2].legend()
    
    # 4. Two-Part Hurdle Model
    twopart_preds = preds_dict["Two-Part Hurdle Model"]
    sns.histplot(twopart_preds, bins=40, ax=axes[3], color='purple')
    axes[3].axvline(0, color='black', linestyle='--', linewidth=2, label='Ngưỡng 0 GBP')
    axes[3].set_title("4. Two-Part Model (Hurdle: P(Y>0) * E[Y|Y>0])", fontsize=12, fontweight='bold')
    axes[3].set_xlim(-15, 80)
    axes[3].set_xlabel("Mức chi tiêu Add-on (GBP)")
    axes[3].set_ylabel("Số lượng đơn")
    axes[3].legend()
    
    plt.tight_layout()
    plt.savefig(save_path, dpi=300)
    plt.close()
    print(f"[EVAL] Đã lưu biểu đồ phân bố đối chứng tại: {save_path}")
