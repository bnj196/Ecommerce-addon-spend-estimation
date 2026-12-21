"""Controller suy luận ML Contextual Cross-Sell, phản hồi CTR & báo cáo phân tích."""

from backend.controllers.auth_controller import current_user, check_owner
from fastapi import Depends, APIRouter, Header
from backend.models.schemas import ContextRequestDTO, RecFeedbackDTO
from backend.services.cross_sell_service import cross_sell_service

router = APIRouter(prefix="/api", tags=["AI / ML"])


@router.post("/contextual-cross-sell")
def contextual_cross_sell(req: ContextRequestDTO, authorization: str | None = Header(None)):
    if req.customer_id is not None:
        user = current_user(authorization)
        check_owner(req.customer_id, user)
        req.prior_orders = user["PriorOrders"]
        req.recency_days = max(0, user["RecencyDays"])
        req.is_returning = req.prior_orders > 0
        req.prior_avg_spend = user["PriorAvgSpend"] or 0
    else:
        req.log_to_db = False
    return cross_sell_service.predict_and_log(req)


@router.post("/recommendations/feedback")
def recommendation_feedback(body: RecFeedbackDTO, user=Depends(current_user)):
    return cross_sell_service.submit_feedback(body, user["CustomerId"])


@router.get("/analytics/matrix-performance", tags=["Analytics"])
def analytics_matrix_performance():
    return cross_sell_service.get_matrix_performance()
