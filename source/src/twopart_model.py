"""
Mô hình Hai Phần (Two-Part Hurdle Model).
Kết hợp:
    - Phần 1: Logistic Regression dự báo xác suất phát sinh chi tiêu P(Y > 0 | X).
    - Phần 2: Hồi quy Log-Linear (Ridge) trên nhóm chi tiêu dương (Y > 0) kèm hiệu chỉnh Duan's Smearing.
Đảm bảo giá trị dự báo luôn >= 0 GBP.
"""

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression, Ridge


class TwoPartModel:
    def __init__(self, ridge_alpha: float = 1.0):
        self.part1_clf = LogisticRegression(max_iter=1000, random_state=42)
        self.part2_reg = Ridge(alpha=ridge_alpha, random_state=42)
        self.smearing_factor_ = 1.0
        self.is_fitted = False

    def fit(self, X: pd.DataFrame, y: pd.Series):
        # 1. Huấn luyện Phần 1: Xác suất mua add-on
        has_addon = (y > 0).astype(int)
        self.part1_clf.fit(X, has_addon)
        
        # 2. Huấn luyện Phần 2: Mức chi tiêu khi Y > 0
        pos_mask = (y > 0)
        X_pos = X[pos_mask]
        y_pos = y[pos_mask]
        
        # Biến đổi Logarit: ln(y)
        log_y_pos = np.log(y_pos)
        self.part2_reg.fit(X_pos, log_y_pos)
        
        # Tính hệ số hiệu chỉnh Duan's Smearing để triệt tiêu chệch số mũ:
        # s = (1/N) * sum(exp(residuals))
        preds_log = self.part2_reg.predict(X_pos)
        residuals = log_y_pos - preds_log
        self.smearing_factor_ = np.mean(np.exp(residuals))
        
        self.is_fitted = True
        return self

    def predict_proba_positive(self, X: pd.DataFrame) -> np.ndarray:
        """Dự báo xác suất vượt rào có mua kèm P(Y > 0 | X)."""
        if not self.is_fitted:
            raise RuntimeError("Mô hình Two-Part chưa được fit.")
        return self.part1_clf.predict_proba(X)[:, 1]

    def predict_conditional_amount(self, X: pd.DataFrame) -> np.ndarray:
        """Dự báo mức chi tiêu kỳ vọng nếu khách có mua E[Y | Y > 0, X]."""
        if not self.is_fitted:
            raise RuntimeError("Mô hình Two-Part chưa được fit.")
        pred_log_pos = self.part2_reg.predict(X)
        return np.maximum(np.exp(pred_log_pos) * self.smearing_factor_, 0.0)

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        """
        Dự báo kỳ vọng: E[Y|X] = P(Y > 0 | X) * E[Y | Y > 0, X]
        với E[Y | Y > 0, X] = exp(X * delta) * Duan's Smearing Factor
        """
        prob_pos = self.predict_proba_positive(X)
        pred_pos_spend = self.predict_conditional_amount(X)
        expected_y = prob_pos * pred_pos_spend
        return np.maximum(expected_y, 0.0)

    def get_two_tier_effects(self, feature_names: list[str] | None = None) -> pd.DataFrame:
        """Trích xuất tác động 2 tầng: Tầng 1 (Vượt rào - Odds Ratio) & Tầng 2 (Mức chi - % thay đổi)."""
        if not self.is_fitted:
            raise RuntimeError("Mô hình Two-Part chưa được fit.")
        gammas = self.part1_clf.coef_[0]
        deltas = self.part2_reg.coef_
        names = feature_names if feature_names is not None else [f"x_{i}" for i in range(len(gammas))]
        return pd.DataFrame({
            'feature': names,
            'gamma_hurdle': gammas,
            'odds_ratio': np.exp(np.clip(gammas, -20, 20)),
            'delta_amount': deltas,
            'pct_effect_if_buy': (np.exp(np.clip(deltas, -20, 20)) - 1.0) * 100.0,
        })
