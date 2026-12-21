"""Controller Giỏ hàng (Cart CRUD)."""

from backend.controllers.auth_controller import current_user, check_owner
from fastapi import Depends, APIRouter, HTTPException
from backend.models.schemas import CartQtyPatchDTO, CartUpsertDTO
from backend.services.cart_service import cart_service

def own_cart(customer_id: int, user=Depends(current_user)):
    check_owner(customer_id, user)


router = APIRouter(prefix="/api/cart", tags=["Cart"], dependencies=[Depends(own_cart)])


@router.get("/{customer_id}")
def get_cart(customer_id: int):
    try:
        return cart_service.get_cart(customer_id)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.post("/{customer_id}/items")
def upsert_cart_item(customer_id: int, body: CartUpsertDTO):
    try:
        return cart_service.add_or_increment_item(customer_id, body)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except LookupError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.patch("/{customer_id}/items/{stock_code}")
def update_cart_qty(customer_id: int, stock_code: str, body: CartQtyPatchDTO):
    try:
        return cart_service.update_quantity(customer_id, stock_code, body.quantity)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))


@router.delete("/{customer_id}")
def clear_cart(customer_id: int):
    try:
        return cart_service.clear_cart(customer_id)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
