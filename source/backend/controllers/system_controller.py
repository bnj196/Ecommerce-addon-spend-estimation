"""Controller hệ thống: Health, DB Reconnect, danh sách Model."""

from fastapi import APIRouter
from backend.core.config import DB_NAME
from backend.core.database import db_manager
from backend.services.cross_sell_service import cross_sell_service
from backend.services.ml_inference_service import ml_inference_service

router = APIRouter(prefix="/api", tags=["System"])


@router.get("/health")
def health():
    return {
        "status": "ok",
        "architecture": "MVC + Service Layer",
        "db_connected": db_manager.is_connected,
        "db_name": DB_NAME,
        "models_loaded": ml_inference_service.model_names,
        "recommender_metrics": ml_inference_service.recommender_metrics,
    }


@router.post("/db/reconnect")
def reconnect_db():
    return {"db_connected": db_manager.refresh(), "db_name": DB_NAME}


@router.get("/models", tags=["AI / ML"])
def list_models():
    return cross_sell_service.list_models()
