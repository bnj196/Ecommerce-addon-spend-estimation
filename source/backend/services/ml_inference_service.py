"""Service suy luận Học máy thực (ZERO Rule-Base!): Two-Part, Tobit, OLS & Contextual Recommender."""

from __future__ import annotations

import os
import warnings
import joblib
import pandas as pd

from backend.core.config import MODELS_DIR
from backend.models.schemas import ContextRequestDTO
from src.data_loader import EXPANDED_BINARY, EXPANDED_CONTINUOUS

warnings.filterwarnings("ignore")

FEATURE_COLS = EXPANDED_CONTINUOUS + EXPANDED_BINARY


class MLInferenceService:
    def __init__(self) -> None:
        self.scaler = joblib.load(os.path.join(MODELS_DIR, "scaler.joblib"))
        self.twopart = joblib.load(os.path.join(MODELS_DIR, "twopart_model.joblib"))
        self.tobit = joblib.load(os.path.join(MODELS_DIR, "tobit_model.joblib"))
        self.ols = joblib.load(os.path.join(MODELS_DIR, "ols_model.joblib"))
        self.decision_sys = joblib.load(os.path.join(MODELS_DIR, "decision_system.joblib"))
        self.ctx_rec = joblib.load(os.path.join(MODELS_DIR, "contextual_recommender.joblib"))

    @property
    def model_names(self) -> list[str]:
        return [
            "twopart_model.joblib",
            "tobit_model.joblib",
            "ols_model.joblib",
            "decision_system.joblib",
            "contextual_recommender.joblib",
        ]

    @property
    def recommender_metrics(self) -> dict:
        return self.ctx_rec["metrics"]

    def _build_features(self, req: ContextRequestDTO) -> pd.DataFrame:
        main_spend = sum(max(0.0, it.price) * max(1, it.qty) for it in req.items)
        main_qty = sum(max(1, it.qty) for it in req.items)
        n_unique = len(req.items)
        avg_price = (main_spend / main_qty) if main_qty > 0 else 0.0
        max_price = max((it.price for it in req.items), default=0.0)
        cats = {it.category for it in req.items}
        country = req.country

        row = {
            "main_spend": main_spend,
            "main_quantity": main_qty,
            "hour_of_day": req.hour_of_day,
            "day_of_week": req.day_of_week,
            "n_unique_items": n_unique,
            "avg_item_price": avg_price,
            "max_item_price": max_price,
            "prior_orders": req.prior_orders if req.is_returning else 0,
            "prior_avg_spend": req.prior_avg_spend if req.is_returning else 0.0,
            "recency_days": req.recency_days if req.is_returning else 0.0,
            "month": req.month,
            "is_uk": int(country == "United Kingdom"),
            "is_returning": int(req.is_returning),
            "is_peak_season": int(req.is_peak_season),
            "cat_CHRISTMAS": int("CHRISTMAS" in cats),
            "cat_GIFT_DECOR": int("GIFT_DECOR" in cats),
            "cat_KITCHEN_HOME": int("KITCHEN_HOME" in cats),
            "cat_STATIONERY_CRAFT": int("STATIONERY_CRAFT" in cats),
            "country_Germany": int(country == "Germany"),
            "country_France": int(country == "France"),
            "country_EIRE": int(country == "EIRE"),
            "country_Other": int(country not in {"United Kingdom", "Germany", "France", "EIRE"}),
        }
        return pd.DataFrame([row])[FEATURE_COLS]

    def predict(self, req: ContextRequestDTO) -> dict:
        X_raw = self._build_features(req)
        X_scaled = X_raw.copy()
        X_scaled[EXPANDED_CONTINUOUS] = self.scaler.transform(X_scaled[EXPANDED_CONTINUOUS])

        if len(req.items) == 0:
            p_buy, e_amt, expected_addon, tobit_pred, ols_pred = 0.0, 0.0, 0.0, 0.0, 0.0
        else:
            p_buy = float(self.twopart.predict_proba_positive(X_scaled)[0])
            e_amt = float(self.twopart.predict_conditional_amount(X_scaled)[0])
            expected_addon = float(p_buy * e_amt)
            tobit_pred = float(self.tobit.predict(X_scaled)[0])
            ols_pred = float(self.ols.predict(X_scaled)[0])

        cell_key = self.decision_sys._classify_cell(p_buy, e_amt)

        X_rec = X_raw.copy()
        X_rec[self.ctx_rec["continuous_cols"]] = self.ctx_rec["scaler"].transform(
            X_rec[self.ctx_rec["continuous_cols"]]
        )
        in_cart = {it.stockCode for it in req.items}

        scored = []
        for sku in self.ctx_rec["target_skus"]:
            if sku in in_cart:
                continue
            prob = float(self.ctx_rec["classifiers"][sku].predict_proba(X_rec)[0, 1])
            meta = self.ctx_rec["sku_meta"][sku]
            scored.append({
                "stockCode": sku,
                "description": meta["description"],
                "price": round(float(meta["price"]), 2),
                "orders": int(meta["orders"]),
                "prob": round(prob, 4),
            })

        scored.sort(key=lambda x: x["prob"], reverse=True)
        recs = scored[: max(1, min(req.top_k, 12))]

        return {
            "inference_mode": "LIVE_ML_MODEL",
            "p_buy": round(p_buy, 4),
            "e_amt": round(e_amt, 2),
            "expected_addon": round(expected_addon, 2),
            "tobit_pred": round(max(0.0, tobit_pred), 2),
            "ols_pred": round(ols_pred, 2),
            "cell_key": cell_key,
            "p_threshold": round(float(self.decision_sys.p_threshold), 4),
            "amt_threshold": round(float(self.decision_sys.amt_threshold), 2),
            "recommender_metrics": self.recommender_metrics,
            "recommendations": recs,
            "main_spend_gbp": round(float(X_raw["main_spend"].iat[0]), 2),
        }


ml_inference_service = MLInferenceService()
