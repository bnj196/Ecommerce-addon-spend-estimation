"""Repository truy xuất bảng Orders, OrderItems và Stored Procedure sp_AddPostPurchaseUpsell."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta
from typing import Optional

from backend.core.database import db_manager
from backend.models.schemas import CartItemDTO


class OrderRepository:
    def create_order(
        self,
        customer_id: int,
        country: str,
        items: list[CartItemDTO],
        discount_gbp: float = 0.0,
    ) -> dict:
        order_code = f"#NC-{uuid.uuid4().hex[:6].upper()}"
        post_exp = datetime.now() + timedelta(minutes=15)

        with db_manager.connection() as conn:
            cur = conn.cursor()
            main_spend = 0.0
            addon_spend = 0.0
            resolved = []
            # Lock the cart until both the order and cart deletion commit.
            cur.execute("""
                SELECT p.StockCode, ci.Quantity, ci.ProductId, ci.UnitPriceGBP, p.IsAddon
                FROM dbo.CartItems ci WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.Products p ON p.ProductId = ci.ProductId
                WHERE ci.CustomerId = ?
            """, customer_id)
            cart = {row[0]: row for row in cur.fetchall()}
            if not cart or len(items) != len(cart) or {it.stockCode for it in items} != set(cart):
                raise ValueError("Giỏ hàng đã thay đổi. Vui lòng tải lại.")
            for it in items:
                _, quantity, pid, price, is_addon = cart[it.stockCode]
                unit_p = float(price)
                if quantity != it.qty or abs(unit_p - it.price) > 0.0001:
                    raise ValueError("Giá hoặc số lượng đã thay đổi. Vui lòng tải lại.")
                line_tot = unit_p * it.qty
                if is_addon:
                    addon_spend += line_tot
                else:
                    main_spend += line_tot
                resolved.append((pid, it.qty, unit_p, int(is_addon)))

            if discount_gbp > addon_spend * 0.5 + 0.00001:
                raise ValueError("Giảm giá vượt mức cho phép.")
            total = max(0.0, main_spend + addon_spend - discount_gbp)
            cur.execute(
                """
                INSERT INTO dbo.Orders
                    (OrderCode, CustomerId, Country, MainSpendGBP, AddonSpendGBP, DiscountGBP, TotalGBP, OrderStatus, PostPurchaseExp)
                OUTPUT INSERTED.OrderId
                VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)
                """,
                order_code, customer_id, country, main_spend, addon_spend, discount_gbp, total, post_exp,
            )
            order_id = int(cur.fetchone()[0])

            for pid, qty, unit_p, is_addon in resolved:
                cur.execute(
                    "INSERT INTO dbo.OrderItems (OrderId, ProductId, Quantity, UnitPriceGBP, IsAddon) VALUES (?, ?, ?, ?, ?)",
                    order_id, pid, qty, unit_p, is_addon,
                )

            cur.execute("""
                UPDATE dbo.Customers
                SET PriorAvgSpend = (PriorAvgSpend * PriorOrders + ?) / (PriorOrders + 1),
                    PriorOrders = PriorOrders + 1, LastOrderDate = SYSDATETIME()
                WHERE CustomerId = ?
            """, total, customer_id)
            cur.execute("DELETE FROM dbo.CartItems WHERE CustomerId = ?", customer_id)
            conn.commit()
        return {
            "order_id": order_id,
            "order_code": order_code,
            "total_gbp": round(total, 2),
            "post_purchase_expires_at": post_exp.isoformat(),
        }

    def get_order(self, order_code: str) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT OrderId, OrderCode, CustomerId, OrderDate, Country,
                       CAST(MainSpendGBP AS FLOAT) AS MainSpendGBP,
                       CAST(AddonSpendGBP AS FLOAT) AS AddonSpendGBP,
                       CAST(DiscountGBP AS FLOAT) AS DiscountGBP,
                       CAST(TotalGBP AS FLOAT) AS TotalGBP,
                       OrderStatus, PostPurchaseExp
                FROM dbo.Orders WHERE OrderCode = ?
                """,
                order_code,
            )
            orders = db_manager.rows_to_dicts(cur)
            if not orders:
                return None
            oid = orders[0]["OrderId"]
            cur.execute(
                """
                SELECT p.StockCode, p.NameVi, oi.Quantity,
                       CAST(oi.UnitPriceGBP AS FLOAT) AS UnitPriceGBP,
                       oi.IsAddon, oi.CrossSellSource,
                       CAST(oi.DiscountPct AS FLOAT) AS DiscountPct,
                       CAST(oi.LineTotalGBP AS FLOAT) AS LineTotalGBP
                FROM dbo.OrderItems oi
                INNER JOIN dbo.Products p ON p.ProductId = oi.ProductId
                WHERE oi.OrderId = ?
                """,
                oid,
            )
            return {"order": orders[0], "items": db_manager.rows_to_dicts(cur)}

    def add_post_purchase_upsell(
        self,
        order_code: str,
        addon_stock_code: str,
        discount_pct: float = 20.0,
    ) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute("""
                SELECT o.CustomerId, o.TotalGBP
                FROM dbo.Orders o WITH (UPDLOCK, HOLDLOCK)
                JOIN dbo.Products p ON p.StockCode = ? AND p.IsAddon = 1 AND p.IsActive = 1
                WHERE o.OrderCode = ? AND o.OrderStatus = 'CONFIRMED'
                    AND NOT EXISTS (SELECT 1 FROM dbo.OrderItems oi
                                    WHERE oi.OrderId = o.OrderId AND oi.ProductId = p.ProductId)
            """, addon_stock_code, order_code)
            previous = cur.fetchone()
            if not previous:
                raise ValueError("Sản phẩm đã có trong đơn hoặc không đủ điều kiện mua kèm.")
            cur.execute(
                "EXEC dbo.sp_AddPostPurchaseUpsell @OrderCode = ?, @AddonStockCode = ?, @DiscountPct = ?",
                order_code, addon_stock_code, discount_pct,
            )
            rows = db_manager.rows_to_dicts(cur)
            if not rows:
                raise ValueError("Không có xác nhận gộp đơn.")
            cur.execute("""
                UPDATE dbo.Customers SET PriorAvgSpend = PriorAvgSpend + ? / NULLIF(PriorOrders, 0)
                WHERE CustomerId = ? AND PriorOrders > 0
            """, rows[0]["TotalGBP"] - previous[1], previous[0])
            conn.commit()
            return rows[0]


order_repo = OrderRepository()
