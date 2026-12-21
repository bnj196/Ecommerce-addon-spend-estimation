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

    def marginal_effects(self, X: pd.DataFrame) -> np.ndarray:
        """
        Tính Hiệu ứng biên trung bình (Average Marginal Effects) trên kỳ vọng vô điều kiện:
        dE[y|x]/dx_j = mean(Phi(x^T beta / sigma)) * beta_j
        """
        if not self.is_fitted:
            raise RuntimeError("Mô hình Tobit chưa được fit.")
        X_mat = np.column_stack([np.ones(len(X)), X.values])
        all_beta = np.append(self.intercept_, self.coef_)
        xb = np.dot(X_mat, all_beta)
        scale_factor = float(np.mean(norm.cdf(xb / self.sigma_)))
        return scale_factor * self.coef_

    def compute_inference(
        self,
        X: pd.DataFrame,
        y: pd.Series,
        feature_names: list[str] | None = None,
    ) -> pd.DataFrame:
        """
        Tính sai số chuẩn (SE), z-stat, p-value và khoảng tin cậy 95% bằng Hessian số học tại MLE.
        """
        if not self.is_fitted:
            raise RuntimeError("Mô hình Tobit chưa được fit.")

        X_mat = np.column_stack([np.ones(len(X)), X.values])
        y_vec = y.values
        theta = np.concatenate([[self.intercept_], self.coef_, [np.log(self.sigma_)]])
        n_params = len(theta)

        # Tính Hessian của hàm -log-likelihood bằng sai phân trung tâm
        eps = 1e-4
        hess = np.zeros((n_params, n_params), dtype=float)
        f0 = self._neg_log_likelihood(theta, X_mat, y_vec)
        for i in range(n_params):
            ei = np.zeros(n_params)
            ei[i] = eps
            f_plus = self._neg_log_likelihood(theta + ei, X_mat, y_vec)
            f_minus = self._neg_log_likelihood(theta - ei, X_mat, y_vec)
            hess[i, i] = (f_plus - 2.0 * f0 + f_minus) / (eps ** 2)
            for j in range(i + 1, n_params):
                ej = np.zeros(n_params)
                ej[j] = eps
                f_pp = self._neg_log_likelihood(theta + ei + ej, X_mat, y_vec)
                f_pm = self._neg_log_likelihood(theta + ei - ej, X_mat, y_vec)
                f_mp = self._neg_log_likelihood(theta - ei + ej, X_mat, y_vec)
                f_mm = self._neg_log_likelihood(theta - ei - ej, X_mat, y_vec)
                hess[i, j] = hess[j, i] = (f_pp - f_pm - f_mp + f_mm) / (4.0 * eps ** 2)

        cov = np.linalg.pinv(hess)
        se_all = np.sqrt(np.maximum(np.diag(cov), 1e-12))

        beta_coef = self.coef_
        se_coef = se_all[1:-1]
        z_stats = beta_coef / se_coef
        p_values = 2.0 * (1.0 - norm.cdf(np.abs(z_stats)))
        ci_low = beta_coef - 1.96 * se_coef
        ci_high = beta_coef + 1.96 * se_coef
        ame = self.marginal_effects(X)

        names = feature_names if feature_names is not None else list(X.columns)
        return pd.DataFrame({
            'feature': names,
            'tobit_beta': beta_coef,
            'marginal_effect_gbp': ame,
            'std_err': se_coef,
            'z_stat': z_stats,
            'p_value': p_values,
            'ci_95_low': ci_low,
            'ci_95_high': ci_high,
            'significant_p05': p_values < 0.05,
        })
