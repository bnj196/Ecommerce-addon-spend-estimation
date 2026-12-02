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

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        """
        Dự báo kỳ vọng: E[Y|X] = P(Y > 0 | X) * E[Y | Y > 0, X]
        với E[Y | Y > 0, X] = exp(X * delta) * Duan's Smearing Factor
        """
        if not self.is_fitted:
            raise RuntimeError("Mô hình Two-Part chưa được fit.")
            
        prob_pos = self.part1_clf.predict_proba(X)[:, 1]
        pred_log_pos = self.part2_reg.predict(X)
        pred_pos_spend = np.exp(pred_log_pos) * self.smearing_factor_
        
        expected_y = prob_pos * pred_pos_spend
        return np.maximum(expected_y, 0.0)
