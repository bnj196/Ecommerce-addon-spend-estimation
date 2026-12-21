"""Controller Đơn hàng & Post-Purchase Upsell."""

from backend.controllers.auth_controller import current_user, check_owner
from fastapi import Depends, APIRouter, HTTPException
from backend.models.schemas import OrderCreateDTO, PostPurchaseUpsellDTO
from backend.services.order_service import order_service

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.post("")
def create_order(body: OrderCreateDTO, user=Depends(current_user)):
    check_owner(body.customer_id, user)
    try:
        return order_service.create_order(body)
    except ValueError as e:
        raise HTTPException(409, str(e))
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.get("/{order_code}")
def get_order(order_code: str, user=Depends(current_user)):
    try:
        data = order_service.get_order(order_code)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    if not data:
        raise HTTPException(status_code=404, detail="Không tìm thấy đơn hàng.")
    check_owner(data["order"]["CustomerId"], user)
    return data


@router.post("/{order_code}/post-purchase-upsell")
def post_purchase_upsell(order_code: str, body: PostPurchaseUpsellDTO, user=Depends(current_user)):
    get_order(order_code, user)
    try:
        return order_service.apply_post_purchase_upsell(order_code, body)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
