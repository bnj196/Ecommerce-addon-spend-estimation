"""Service nghiệp vụ Đơn hàng & Post-Purchase Upsell (-20% trong 15 phút)."""

from __future__ import annotations

from typing import Optional
from backend.core.database import db_manager
from backend.models.schemas import OrderCreateDTO, PostPurchaseUpsellDTO
from backend.repositories.order_repository import order_repo


class OrderService:
    def _ensure_db(self) -> None:
        if not db_manager.is_connected:
            raise ConnectionError("SQL Server chưa kết nối.")

    def create_order(self, dto: OrderCreateDTO) -> dict:
        self._ensure_db()
        return order_repo.create_order(
            customer_id=dto.customer_id,
            country=dto.country,
            items=dto.items,
            discount_gbp=dto.discount_gbp,
        )

    def get_order(self, order_code: str) -> Optional[dict]:
        self._ensure_db()
        return order_repo.get_order(order_code)

    def apply_post_purchase_upsell(self, order_code: str, dto: PostPurchaseUpsellDTO) -> dict:
        self._ensure_db()
        updated = order_repo.add_post_purchase_upsell(
            order_code=order_code,
            addon_stock_code=dto.addon_stock_code,
            discount_pct=dto.discount_pct,
        )
        return {"status": "ok", "order": updated}


order_service = OrderService()
