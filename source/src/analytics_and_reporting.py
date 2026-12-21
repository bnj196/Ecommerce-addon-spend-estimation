"""
Mô-đun Phân tích Yếu tố Quyết định & Xuất Bộ Output Quản lý (Tài liệu 4 - Mục 3 & 5).
Bao gồm:
    1. Phân tầng biến mục tiêu (Không mua / Mua ít-TB / Mua nhiều > Q75).
    2. Bảng xếp hạng yếu tố quyết định (Driver Ranking Table) kết hợp Tobit Marginal Effects & Two-Part 2 tầng.
    3. Bảng chân dung khách hàng (Persona Comparison: Y=0 vs Nhóm mua nhiều).
    4. Biểu đồ trực quan (Tornado Chart & Heatmap phân khúc/thời gian).
    5. Mô phỏng tác động (What-if Simulation) trên tập Test.
"""

from __future__ import annotations

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns


FEATURE_DESCRIPTIONS = {
    "main_spend": "Tổng tiền hàng chính trong giỏ (GBP)",
    "main_quantity": "Tổng số lượng sản phẩm chính",
    "hour_of_day": "Giờ lập hóa đơn trong ngày",
    "day_of_week": "Thứ trong tuần (0=Thứ 2 .. 6=CN)",
    "is_uk": "Khách hàng nội địa Anh (UK)",
    "n_unique_items": "Số mã sản phẩm (StockCode) khác nhau",
    "avg_item_price": "Đơn giá trung bình mỗi món chính (GBP)",
    "max_item_price": "Đơn giá món chính đắt nhất trong giỏ (GBP)",
    "prior_orders": "Số đơn hàng trước đó của khách (Frequency)",
    "prior_avg_spend": "Chi tiêu TB các đơn trước đó (Monetary)",
    "recency_days": "Số ngày kể từ lần mua gần nhất (Recency)",
    "month": "Tháng trong năm",
    "is_returning": "Khách hàng quay lại (đã từng mua trước đó)",
    "is_peak_season": "Mùa cao điểm lễ hội (Tháng 11–12)",
    "cat_CHRISTMAS": "Ngành hàng chủ đạo: Giáng sinh / Lễ hội",
    "cat_GIFT_DECOR": "Ngành hàng chủ đạo: Quà tặng & Trang trí",
    "cat_KITCHEN_HOME": "Ngành hàng chủ đạo: Gia dụng / Nhà bếp",
    "cat_STATIONERY_CRAFT": "Ngành hàng chủ đạo: Văn phòng phẩm / Thủ công",
    "country_Germany": "Thị trường quốc tế: Đức (Germany)",
    "country_France": "Thị trường quốc tế: Pháp (France)",
    "country_EIRE": "Thị trường quốc tế: Ireland (EIRE)",
    "country_Other": "Thị trường quốc tế khác (Other)",
}


def compute_q75_threshold(y_train: pd.Series) -> float:
    """Ngưỡng Q75 của nhóm có mua add-on (Y > 0) trên tập Train."""
    y_pos = y_train[y_train > 0]
    return float(np.quantile(y_pos, 0.75)) if len(y_pos) > 0 else 0.0


def assign_spend_tiers(y: pd.Series, q75_threshold: float) -> pd.Series:
    """Phân tầng hóa đơn thành 3 nhóm: 0 (Y=0), 1 (0 < Y <= Q75), 2 (Mua nhiều > Q75)."""
    conditions = [y <= 0, (y > 0) & (y <= q75_threshold), y > q75_threshold]
    choices = ["Nhóm 0: Không mua (Y=0)", "Nhóm 1: Mua ít / TB", "Nhóm 2: Mua nhiều (>Q75)"]
    return pd.Series(np.select(conditions, choices, default=choices[0]), index=y.index)


def build_driver_ranking_table(
    tobit_model: object,
    twopart_model: object,
    X_train: pd.DataFrame,
    y_train: pd.Series,
    feature_names: list[str],
) -> pd.DataFrame:
    """Tổng hợp Driver Ranking Table từ Tobit (Marginal Effects + p-value) & Two-Part (2 tầng)."""
    tobit_inf = tobit_model.compute_inference(X_train, y_train, feature_names=feature_names)
    tp_eff = twopart_model.get_two_tier_effects(feature_names=feature_names)

    merged = tobit_inf.merge(tp_eff, on="feature", how="left")
    merged["business_meaning"] = merged["feature"].map(
        lambda f: FEATURE_DESCRIPTIONS.get(f, f)
    )
    merged["abs_marginal_effect"] = merged["marginal_effect_gbp"].abs()
    merged = merged.sort_values("abs_marginal_effect", ascending=False).drop(
        columns=["abs_marginal_effect"]
    )
    return merged.reset_index(drop=True)


def build_persona_comparison(
    X_raw: pd.DataFrame,
    y: pd.Series,
    q75_threshold: float,
) -> pd.DataFrame:
    """So sánh chỉ số trung bình giữa Nhóm không mua (Y=0) và Nhóm mua nhiều (>Q75)."""
    df_eval = X_raw.copy()
    df_eval["addon_spend"] = y.values
    tiers = assign_spend_tiers(y, q75_threshold)

    zero_group = df_eval[tiers == "Nhóm 0: Không mua (Y=0)"]
    high_group = df_eval[tiers == "Nhóm 2: Mua nhiều (>Q75)"]

    mean_zero = zero_group.mean(numeric_only=True)
    mean_high = high_group.mean(numeric_only=True)

    comparison = pd.DataFrame(
        {
            "feature": mean_zero.index,
            "business_meaning": [FEATURE_DESCRIPTIONS.get(c, c) for c in mean_zero.index],
            "mean_non_buyer_Y0": np.round(mean_zero.values, 3),
            "mean_high_buyer_top25": np.round(mean_high.values, 3),
        }
    )
    comparison["diff_high_vs_zero"] = np.round(
        comparison["mean_high_buyer_top25"] - comparison["mean_non_buyer_Y0"], 3
    )
    comparison["ratio_high_to_zero"] = np.where(
        comparison["mean_non_buyer_Y0"].abs() > 1e-6,
        np.round(comparison["mean_high_buyer_top25"] / comparison["mean_non_buyer_Y0"], 2),
        np.nan,
    )
    return comparison


def plot_driver_tornado(driver_df: pd.DataFrame, save_path: str, top_n: int = 15) -> None:
    """Vẽ Tornado / Bar Chart cho Top yếu tố quyết định (Marginal Effects & Two-Part Odds Ratio)."""
    plt.style.use("seaborn-v0_8-whitegrid" if "seaborn-v0_8-whitegrid" in plt.style.available else "default")
    top_df = driver_df.head(top_n).iloc[::-1].copy()

    fig, axes = plt.subplots(1, 2, figsize=(15, 7))

    # Left: Tobit Marginal Effect (GBP)
    colors_m = ["#2e7d32" if v >= 0 else "#c62828" for v in top_df["marginal_effect_gbp"]]
    axes[0].barh(top_df["feature"], top_df["marginal_effect_gbp"], color=colors_m)
    axes[0].axvline(0, color="black", linewidth=1)
    axes[0].set_title("Tác động biên kỳ vọng Tobit (GBP / 1 đơn vị)", fontsize=11, fontweight="bold")
    axes[0].set_xlabel("Thay đổi chi tiêu Add-on kỳ vọng (GBP)")

    # Right: Two-Part Tier 1 Log-Odds (gamma)
    colors_g = ["#1565c0" if v >= 0 else "#ef6c00" for v in top_df["gamma_hurdle"]]
    axes[1].barh(top_df["feature"], top_df["gamma_hurdle"], color=colors_g)
    axes[1].axvline(0, color="black", linewidth=1)
    axes[1].set_title("Động lực Vượt rào Y>0 (Two-Part Tầng 1: Gamma)", fontsize=11, fontweight="bold")
    axes[1].set_xlabel("Hệ số Log-Odds (Gamma)")

    plt.tight_layout()
    plt.savefig(save_path, dpi=300)
    plt.close()
    print(f"[REPORT] Đã lưu biểu đồ Tornado Driver Ranking tại: {save_path}")


def plot_segment_heatmap(invoice_df: pd.DataFrame, save_path: str) -> None:
    """Vẽ Heatmap khung giờ vàng (Thứ x Giờ) và thị trường x mùa cao điểm."""
    plt.style.use("seaborn-v0_8-whitegrid" if "seaborn-v0_8-whitegrid" in plt.style.available else "default")
    fig, axes = plt.subplots(1, 2, figsize=(15, 6))

    # 1. Heatmap tỷ lệ mua kèm (%) theo Thứ x Giờ
    pivot_time = (
        invoice_df.pivot_table(
            index="day_of_week", columns="hour_of_day", values="has_addon", aggfunc="mean"
        )
        * 100.0
    )
    sns.heatmap(pivot_time, cmap="YlGnBu", annot=False, ax=axes[0], cbar_kws={"label": "Tỷ lệ mua kèm (%)"})
    axes[0].set_title("Heatmap Tỷ lệ mua kèm (%) theo Thứ & Giờ", fontsize=11, fontweight="bold")
    axes[0].set_xlabel("Giờ trong ngày")
    axes[0].set_ylabel("Thứ (0=T2 .. 6=CN)")

    # 2. Heatmap mức chi Add-on TB (GBP) theo Thị trường x Mùa cao điểm
    pivot_mkt = invoice_df.pivot_table(
        index="country_group", columns="is_peak_season", values="addon_spend", aggfunc="mean"
    )
    pivot_mkt.columns = ["Tháng thường (1–10)", "Mùa cao điểm (11–12)"]
    sns.heatmap(pivot_mkt, cmap="OrRd", annot=True, fmt=".2f", ax=axes[1], cbar_kws={"label": "Add-on TB (GBP)"})
    axes[1].set_title("Chi tiêu Add-on TB (GBP) theo Thị trường & Mùa vụ", fontsize=11, fontweight="bold")
    axes[1].set_xlabel("Mùa vụ")
    axes[1].set_ylabel("Thị trường")

    plt.tight_layout()
    plt.savefig(save_path, dpi=300)
    plt.close()
    print(f"[REPORT] Đã lưu biểu đồ Heatmap phân khúc tại: {save_path}")


def _scale_raw_features(
    X_raw: pd.DataFrame,
    scaler: object,
    continuous_features: list[str],
    binary_features: list[str],
) -> pd.DataFrame:
    scaled_cont = pd.DataFrame(
        scaler.transform(X_raw[continuous_features]),
        columns=continuous_features,
        index=X_raw.index,
    )
    return pd.concat([scaled_cont, X_raw[binary_features]], axis=1)


def run_what_if_simulation(
    decision_system: object,
    X_test_raw: pd.DataFrame,
    scaler: object,
    continuous_features: list[str],
    binary_features: list[str],
) -> pd.DataFrame:
    """
    Mô phỏng What-if trên tập Test:
        - Baseline: Giữ nguyên dữ liệu Test.
        - Kịch bản A: Kích thích tăng 20% giá trị giỏ hàng chính (main_spend * 1.2, avg_item_price * 1.2).
        - Kịch bản B: Chiến dịch mùa cao điểm / quà tặng (is_peak_season = 1 cho toàn bộ).
        - Kịch bản C: Kết hợp A + B.
    """
    scenarios: list[tuple[str, pd.DataFrame]] = [("Baseline (Hiện tại)", X_test_raw.copy())]

    sc_a = X_test_raw.copy()
    sc_a["main_spend"] = sc_a["main_spend"] * 1.20
    if "avg_item_price" in sc_a.columns:
        sc_a["avg_item_price"] = sc_a["avg_item_price"] * 1.20
    scenarios.append(("Kịch bản A: Upsell +20% tiền hàng chính", sc_a))

    sc_b = X_test_raw.copy()
    if "is_peak_season" in sc_b.columns:
        sc_b["is_peak_season"] = 1
    scenarios.append(("Kịch bản B: Chiến dịch kích thích mùa lễ hội", sc_b))

    sc_c = sc_a.copy()
    if "is_peak_season" in sc_c.columns:
        sc_c["is_peak_season"] = 1
    scenarios.append(("Kịch bản C: Kết hợp Upsell +20% & Lễ hội", sc_c))

    rows = []
    base_rev = None
    base_high_cnt = None

    for name, df_raw in scenarios:
        X_scaled = _scale_raw_features(df_raw, scaler, continuous_features, binary_features)
        scored = decision_system.score_and_recommend(X_scaled)

        total_rev = float(scored["Expected_addon_gbp"].sum())
        avg_p_buy = float(scored["P_buy"].mean()) * 100.0
        high_potential_cnt = int(
            scored["cell_key"].isin(["O1_KHACH_HANG_VANG", "O2_TIEM_NANG_CHI_LON"]).sum()
        )
        o1_cnt = int((scored["cell_key"] == "O1_KHACH_HANG_VANG").sum())

        if base_rev is None:
            base_rev = total_rev
            base_high_cnt = max(high_potential_cnt, 1)

        rev_growth_pct = ((total_rev - base_rev) / base_rev) * 100.0 if base_rev > 0 else 0.0
        high_growth_pct = ((high_potential_cnt - base_high_cnt) / base_high_cnt) * 100.0

        rows.append(
            {
                "Kịch bản": name,
                "Tổng doanh thu Add-on kỳ vọng (GBP)": round(total_rev, 2),
                "Tăng trưởng doanh thu (%)": f"{rev_growth_pct:+.2f}%",
                "Xác suất mua kèm TB (%)": round(avg_p_buy, 2),
                "Số đơn Ô 1 + Ô 2 (Chi lớn)": high_potential_cnt,
                "Tăng trưởng nhóm chi lớn (%)": f"{high_growth_pct:+.2f}%",
                "Số đơn Ô 1 (Khách Vàng)": o1_cnt,
            }
        )

    return pd.DataFrame(rows)
