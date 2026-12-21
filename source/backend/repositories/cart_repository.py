"""Repository thao tác CRUD trên bảng CartItems (SQL Server)."""

from __future__ import annotations

from typing import Optional
from backend.core.database import db_manager


class CartRepository:
    def get_cart(self, customer_id: int) -> list[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT ci.CartItemId, p.StockCode, p.NameVi, c.CategoryCode, p.IsAddon,
                       ci.Quantity, ci.VariantLabel, CAST(ci.UnitPriceGBP AS FLOAT) AS UnitPriceGBP
                FROM dbo.CartItems ci
                INNER JOIN dbo.Products p ON p.ProductId = ci.ProductId
                INNER JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
                WHERE ci.CustomerId = ?
                ORDER BY ci.AddedAt DESC
                """,
                customer_id,
            )
            return db_manager.rows_to_dicts(cur)

    def upsert_item(
        self,
        customer_id: int,
        stock_code: str,
        quantity: int,
        variant_label: str,
        unit_price_gbp: Optional[float] = None,
    ) -> None:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute("SELECT ProductId, UnitPriceGBP FROM dbo.Products WHERE StockCode = ? AND IsActive = 1", stock_code)
            prod = cur.fetchone()
            if not prod:
                raise LookupError(f"Không tìm thấy sản phẩm {stock_code}.")
            pid, db_price = int(prod[0]), float(prod[1])
            price = unit_price_gbp if unit_price_gbp is not None else db_price
            cur.execute(
                """
                MERGE dbo.CartItems WITH (HOLDLOCK) AS tgt
                USING (SELECT ? AS CustomerId, ? AS ProductId) AS src
                ON tgt.CustomerId = src.CustomerId AND tgt.ProductId = src.ProductId
                WHEN MATCHED THEN
                    UPDATE SET Quantity = tgt.Quantity + ?, UnitPriceGBP = ?, VariantLabel = ?
                WHEN NOT MATCHED THEN
                    INSERT (CustomerId, ProductId, Quantity, VariantLabel, UnitPriceGBP)
                    VALUES (?, ?, ?, ?, ?);
                """,
                customer_id, pid, quantity, price, variant_label,
                customer_id, pid, quantity, variant_label, price,
            )
            conn.commit()

    def set_item_qty(self, customer_id: int, stock_code: str, quantity: int) -> None:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            if quantity == 0:
                cur.execute(
                    """
                    DELETE ci FROM dbo.CartItems ci
                    INNER JOIN dbo.Products p ON p.ProductId = ci.ProductId
                    WHERE ci.CustomerId = ? AND p.StockCode = ?
                    """,
                    customer_id, stock_code,
                )
            else:
                cur.execute(
                    """
                    UPDATE ci SET Quantity = ?
                    FROM dbo.CartItems ci
                    INNER JOIN dbo.Products p ON p.ProductId = ci.ProductId
                    WHERE ci.CustomerId = ? AND p.StockCode = ?
                    """,
                    quantity, customer_id, stock_code,
                )
            conn.commit()

    def clear_cart(self, customer_id: int) -> None:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute("DELETE FROM dbo.CartItems WHERE CustomerId = ?", customer_id)
            conn.commit()


cart_repo = CartRepository()
