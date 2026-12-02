"""
Mô hình Hồi quy Tobit Loại 1 (Tobit Type I Censored Regression).
Sử dụng phương pháp Ước lượng Hợp lý Cực đại (MLE) bằng scipy.optimize.minimize.
Đảm bảo giá trị dự báo kỳ vọng E[y|x] không bao giờ âm (>= 0 GBP).
"""

import numpy as np
import pandas as pd
from scipy.optimize import minimize
from scipy.stats import norm


class TobitModel:
    def __init__(self):
        self.coef_ = None
        self.intercept_ = None
        self.sigma_ = None
        self.is_fitted = False

    def _neg_log_likelihood(self, params, X, y):
        """Hàm Log-Likelihood âm cần cực tiểu hóa."""
        beta = params[:-1]
        sigma = np.exp(params[-1])  # Bảo đảm sigma luôn dương (> 0)
        
        xb = np.dot(X, beta)
        
        censored_mask = (y == 0)
        uncensored_mask = (y > 0)
        
        ll = 0.0
        
        # 1. Thành phần bị kiểm duyệt tại 0 (y = 0)
        if np.any(censored_mask):
            z_cens = xb[censored_mask] / sigma
            # Dùng logcdf để tránh underflow số học
            ll += np.sum(norm.logcdf(-z_cens))
            
        # 2. Thành phần dương quan sát được (y > 0)
        if np.any(uncensored_mask):
            z_uncens = (y[uncensored_mask] - xb[uncensored_mask]) / sigma
            ll += np.sum(-np.log(sigma) + norm.logpdf(z_uncens))
            
        return -ll

    def fit(self, X: pd.DataFrame, y: pd.Series):
        """Huấn luyện mô hình Tobit bằng MLE qua thuật toán L-BFGS-B."""
        X_mat = np.column_stack([np.ones(len(X)), X.values])
        y_vec = y.values
        
        # Điểm khởi tạo từ OLS
        ols_beta = np.linalg.lstsq(X_mat, y_vec, rcond=None)[0]
        ols_res = y_vec - np.dot(X_mat, ols_beta)
        init_sigma = max(np.std(ols_res), 1.0)
        init_params = np.append(ols_beta, np.log(init_sigma))
        
        res = minimize(
            fun=self._neg_log_likelihood,
            x0=init_params,
            args=(X_mat, y_vec),
            method='L-BFGS-B',
            options={'maxiter': 500, 'disp': False}
        )
        
        best_params = res.x
        self.intercept_ = best_params[0]
        self.coef_ = best_params[1:-1]
        self.sigma_ = np.exp(best_params[-1])
        self.is_fitted = True
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        """
        Dự báo kỳ vọng vô điều kiện E[y|x] chuẩn mực của Tobit Type I:
        E[y|x] = Phi(X*beta / sigma) * (X*beta) + sigma * phi(X*beta / sigma) >= 0
        """
        if not self.is_fitted:
            raise RuntimeError("Mô hình Tobit chưa được fit.")
            
        X_mat = np.column_stack([np.ones(len(X)), X.values])
        all_beta = np.append(self.intercept_, self.coef_)
        xb = np.dot(X_mat, all_beta)
        
        z = xb / self.sigma_
        expected_y = norm.cdf(z) * xb + self.sigma_ * norm.pdf(z)
        return np.maximum(expected_y, 0.0)
