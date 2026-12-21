"""Repository truy xuất bảng Products & Categories (kèm fallback JSON khi DB offline)."""

from __future__ import annotations

import json
import os
from typing import Optional

from backend.core.config import CATALOG_JSON, GBP_TO_VND
from backend.core.database import db_manager


def _load_fallback_products() -> list[dict]:
    items: list[dict] = []
    if not os.path.exists(CATALOG_JSON):
        return items
    with open(CATALOG_JSON, encoding="utf-8") as f:
        cat = json.load(f)
    for p in cat.get("mainProducts", []):
        items.append({
            "StockCode": p["stockCode"],
            "NameVi": p["description"],
            "DescriptionEn": p["description"],
            "CategoryCode": p.get("category", "OTHER"),
            "UnitPriceGBP": float(p["price"]),
            "UnitPriceVND": round(float(p["price"]) * GBP_TO_VND / 1000) * 1000,
            "IsAddon": False,
            "TotalOrdersHist": int(p.get("orders", 0)),
        })
    for a in cat.get("addonProducts", []):
        items.append({
            "StockCode": a["stockCode"],
            "NameVi": a["description"],
            "DescriptionEn": a["description"],
            "CategoryCode": "ADD_ON",
            "UnitPriceGBP": float(a["price"]),
            "UnitPriceVND": round(float(a["price"]) * GBP_TO_VND / 1000) * 1000,
            "IsAddon": True,
            "TotalOrdersHist": int(a.get("orders", 0)),
        })
    return items


class ProductRepository:
    def __init__(self) -> None:
        self._fallback = _load_fallback_products()

    def list_products(
        self,
        category: Optional[str] = None,
        is_addon: Optional[bool] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> tuple[str, list[dict]]:
        if db_manager.is_connected:
            clauses = ["p.IsActive = 1"]
            params: list = []
            if category and category.upper() != "ALL":
                clauses.append("c.CategoryCode = ?")
                params.append(category.upper())
            if is_addon is not None:
                clauses.append("p.IsAddon = ?")
                params.append(int(is_addon))
            if search:
                like = f"%{search}%"
                clauses.append("(p.NameVi LIKE ? OR p.DescriptionEn LIKE ? OR p.StockCode LIKE ?)")
                params.extend([like, like, like])
            params.extend([offset, limit])

            sql = f"""
                SELECT p.ProductId, p.StockCode, p.NameVi, p.DescriptionEn,
                       c.CategoryCode, c.CategoryNameVi,
                       CAST(p.UnitPriceGBP AS FLOAT) AS UnitPriceGBP,
                       CAST(p.UnitPriceVND AS FLOAT) AS UnitPriceVND,
                       p.IsAddon, p.IsShippingFee, p.TotalOrdersHist, p.StockQty
                FROM dbo.Products p
                INNER JOIN dbo.Categories c ON c.CategoryId = p.CategoryId
                WHERE {' AND '.join(clauses)}
                ORDER BY p.TotalOrdersHist DESC
                OFFSET ? ROWS FETCH NEXT ? ROWS ONLY
            """
            with db_manager.connection() as conn:
                cur = conn.cursor()
                cur.execute(sql, *params)
                return "sqlserver", db_manager.rows_to_dicts(cur)

        items = self._fallback
        if category and category.upper() != "ALL":
            items = [p for p in items if p["CategoryCode"] == category.upper()]
        if is_addon is not None:
            items = [p for p in items if p["IsAddon"] == is_addon]
        if search:
            q = search.lower()
            items = [
                p for p in items
                if q in p["NameVi"].lower() or q in p["DescriptionEn"].lower() or q in p["StockCode"].lower()
            ]
        return "fallback_json", items[offset : offset + limit]

    def get_by_stock_code(self, stock_code: str) -> Optional[dict]:
        _, items = self.list_products(search=stock_code, limit=5, offset=0)
        return next((p for p in items if p["StockCode"].upper() == stock_code.upper()), None)


product_repo = ProductRepository()
