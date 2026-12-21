"""
Mô hình Hồi quy Tuyến tính Cổ điển (Baseline OLS Linear Regression).
Dùng làm chuẩn đối chứng để kiểm tra lỗi dự báo âm (< 0 GBP) trên dữ liệu bị kiểm duyệt tại 0.
"""

import numpy as np
import pandas as pd
from sklearn.linear_model import LinearRegression


class BaselineOLS:
    def __init__(self):
        self.model = LinearRegression()
        self.is_fitted = False
        self.intercept_ = None
        self.coef_ = None

    def fit(self, X: pd.DataFrame, y: pd.Series):
        self.model.fit(X, y)
        self.intercept_ = self.model.intercept_
        self.coef_ = self.model.coef_
        self.is_fitted = True
        return self

    def predict(self, X: pd.DataFrame) -> np.ndarray:
        if not self.is_fitted:
            raise RuntimeError("Mô hình OLS chưa được fit.")
        return self.model.predict(X)
