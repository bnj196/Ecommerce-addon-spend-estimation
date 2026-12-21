"""
Hệ thống Gợi ý Ra quyết định 4 ô (Decision Support & Action Matrix).
Triển khai theo Tài liệu 4 (Mục 4):
    - Chấm 2 chỉ số độc lập từ TwoPartModel: P_buy = P(Y > 0 | X) và E_amt = E[Y | Y > 0, X].
    - Phân loại giỏ hàng vào 1 trong 4 ô chiến lược dựa trên ngưỡng (p_threshold, amt_threshold).
"""

from __future__ import annotations

from dataclasses import dataclass
import numpy as np
import pandas as pd


ACTION_MATRIX = {
    "O1_KHACH_HANG_VANG": {
        "label": "Ô 1: Khách hàng Vàng (P_buy Cao & E_amt Cao)",
        "strategy": "Upsell gói cao cấp",
        "action": "Gợi ý combo hộp quà sang trọng + thiệp + dịch vụ bảo đảm vận chuyển để tối đa hóa giá trị đơn.",
    },
    "O2_TIEM_NANG_CHI_LON": {
        "label": "Ô 2: Tiềm năng chi lớn (P_buy Thấp & E_amt Cao)",
        "strategy": "Phá rào Y=0 (Trọng tâm mở rộng)",
        "action": "Hiển thị ưu đãi có điều kiện (VD: thêm hàng chính để giảm 50% phí gói quà hoặc tặng túi quà cơ bản).",
    },
    "O3_DE_CHOT_DON_NHO": {
        "label": "Ô 3: Dễ chốt đơn nhỏ (P_buy Cao & E_amt Thấp)",
        "strategy": "Nâng hạng giỏ quà (Bundle)",
        "action": "Gợi ý nâng cấp từ túi/thiệp lẻ sang combo nhiều món với giá ưu đãi theo bậc.",
    },
    "O4_IT_TIEM_NANG": {
        "label": "Ô 4: Ít tiềm năng (P_buy Thấp & E_amt Thấp)",
        "strategy": "Gợi ý tối giản",
        "action": "Chỉ hiển thị tùy chọn 1-click add-on giá rẻ, tránh pop-up gây giảm tỷ lệ hoàn tất đơn.",
    },
}


@dataclass
class DecisionSystem:
    """Hệ thống phân loại giỏ hàng và sinh gợi ý hành động theo Ma trận 4 ô."""

    twopart_model: object
    p_threshold: float = 0.20
    amt_threshold: float = 15.0

    @classmethod
    def from_training_data(
        cls,
        twopart_model: object,
        X_train: pd.DataFrame,
        y_train: pd.Series,
    ) -> "DecisionSystem":
        """Hiệu chỉnh ngưỡng p_threshold (tỷ lệ mua kèm nền) và amt_threshold (Q75 nhóm Y > 0)."""
        p_train = twopart_model.predict_proba_positive(X_train)
        p_thresh = float(np.median(p_train))
        y_pos = y_train[y_train > 0]
        amt_thresh = float(np.quantile(y_pos, 0.75)) if len(y_pos) > 0 else 15.0
        return cls(twopart_model=twopart_model, p_threshold=p_thresh, amt_threshold=amt_thresh)

    def _classify_cell(self, p_buy: float, e_amt: float) -> str:
        high_p = p_buy >= self.p_threshold
        high_a = e_amt >= self.amt_threshold
        if high_p and high_a:
            return "O1_KHACH_HANG_VANG"
        if (not high_p) and high_a:
            return "O2_TIEM_NANG_CHI_LON"
        if high_p and (not high_a):
            return "O3_DE_CHOT_DON_NHO"
        return "O4_IT_TIEM_NANG"

    def score_and_recommend(self, X_scaled: pd.DataFrame) -> pd.DataFrame:
        """Chấm điểm P_buy, E_amt và gán kịch bản hành động cho từng giỏ hàng."""
        p_buy = self.twopart_model.predict_proba_positive(X_scaled)
        e_amt = self.twopart_model.predict_conditional_amount(X_scaled)
        expected_addon = p_buy * e_amt

        cell_keys = [self._classify_cell(p, a) for p, a in zip(p_buy, e_amt)]
        return pd.DataFrame(
            {
                "P_buy": np.round(p_buy, 4),
                "E_amt_gbp": np.round(e_amt, 2),
                "Expected_addon_gbp": np.round(expected_addon, 2),
                "cell_key": cell_keys,
                "segment_label": [ACTION_MATRIX[k]["label"] for k in cell_keys],
                "strategy": [ACTION_MATRIX[k]["strategy"] for k in cell_keys],
                "recommended_action": [ACTION_MATRIX[k]["action"] for k in cell_keys],
            },
            index=X_scaled.index,
        )
