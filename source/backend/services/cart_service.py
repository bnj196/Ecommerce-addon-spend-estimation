"""Service nghiệp vụ Giỏ hàng (Cart)."""

from __future__ import annotations

from backend.core.database import db_manager
from backend.models.schemas import CartUpsertDTO
from backend.repositories.cart_repository import cart_repo


class CartService:
    def _ensure_db(self) -> None:
        if not db_manager.is_connected:
            raise ConnectionError("SQL Server chưa kết nối.")

    def get_cart(self, customer_id: int) -> dict:
        self._ensure_db()
        return {"customer_id": customer_id, "items": cart_repo.get_cart(customer_id)}

    def add_or_increment_item(self, customer_id: int, dto: CartUpsertDTO) -> dict:
        self._ensure_db()
        cart_repo.upsert_item(
            customer_id=customer_id,
            stock_code=dto.stock_code,
            quantity=dto.quantity,
            variant_label=dto.variant_label,
            unit_price_gbp=dto.unit_price_gbp,
        )
        return self.get_cart(customer_id)

    def update_quantity(self, customer_id: int, stock_code: str, quantity: int) -> dict:
        self._ensure_db()
        cart_repo.set_item_qty(customer_id, stock_code, quantity)
        return self.get_cart(customer_id)

    def clear_cart(self, customer_id: int) -> dict:
        self._ensure_db()
        cart_repo.clear_cart(customer_id)
        return {"customer_id": customer_id, "items": []}


cart_service = CartService()
