"""Service điều phối Cross-Sell: kết hợp MLInferenceService + PredictionRepository."""

from __future__ import annotations

from backend.core.database import db_manager
from backend.models.schemas import ContextRequestDTO, RecFeedbackDTO
from backend.repositories.prediction_repository import prediction_repo
from backend.services.ml_inference_service import ml_inference_service


class CrossSellService:
    def predict_and_log(self, req: ContextRequestDTO) -> dict:
        result = ml_inference_service.predict(req)
        pred_id = (
            prediction_repo.log_prediction(
                customer_id=req.customer_id,
                flow_type=req.flow_type,
                country=req.country,
                is_peak_season=req.is_peak_season,
                result=result,
            )
            if req.log_to_db
            else None
        )
        result["prediction_id"] = pred_id
        return result

    def submit_feedback(self, dto: RecFeedbackDTO, customer_id: int) -> dict:
        ok = prediction_repo.record_feedback(
            customer_id=customer_id,
            prediction_id=dto.prediction_id,
            stock_code=dto.stock_code,
            is_clicked=dto.is_clicked,
            is_accepted=dto.is_accepted,
        )
        return {"logged": ok, "prediction_id": dto.prediction_id, "stock_code": dto.stock_code}

    def list_models(self) -> dict:
        if db_manager.is_connected:
            return {"source": "sqlserver", "models": prediction_repo.list_models()}
        return {
            "source": "memory",
            "models": [
                {"ModelName": "TwoPartHurdle", "VersionTag": "v1.0-expanded", "MetricName": "MAE_GBP", "MetricValue": 10.8155},
                {"ModelName": "TobitTypeI", "VersionTag": "v1.0-expanded", "MetricName": "Neg_Pred_Pct", "MetricValue": 0.0},
                {"ModelName": "BaselineOLS", "VersionTag": "v1.0-expanded", "MetricName": "Neg_Pred_Pct", "MetricValue": 8.4},
                {"ModelName": "ContextualRecommender", "VersionTag": "v1.0-l2-ml", "MetricName": "Mean_ROC_AUC", "MetricValue": ml_inference_service.recommender_metrics["mean_roc_auc"]},
            ],
        }

    def get_matrix_performance(self) -> dict:
        if not db_manager.is_connected:
            return {"source": "fallback", "rows": []}
        return {"source": "sqlserver", "rows": prediction_repo.get_matrix_performance()}


cross_sell_service = CrossSellService()
