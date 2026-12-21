"""Service nghiệp vụ Danh mục, Chi tiết sản phẩm (PDP) & Tìm kiếm thông minh."""

from __future__ import annotations

from typing import Optional

from backend.models.schemas import CartItemDTO, ContextRequestDTO
from backend.repositories.product_repository import product_repo
from backend.services.ml_inference_service import ml_inference_service


class ProductService:
    def list_products(
        self,
        category: Optional[str] = None,
        is_addon: Optional[bool] = None,
        search: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> dict:
        source, items = product_repo.list_products(
            category=category, is_addon=is_addon, search=search, limit=limit, offset=offset
        )
        return {"source": source, "items": items}

    def get_detail_with_fbt(
        self,
        stock_code: str,
        country: str = "United Kingdom",
        is_peak_season: bool = True,
    ) -> Optional[dict]:
        found = product_repo.get_by_stock_code(stock_code)
        if not found:
            return None
        ml = ml_inference_service.predict(
            ContextRequestDTO(
                flow_type="PDP",
                items=[
                    CartItemDTO(
                        stockCode=found["StockCode"],
                        category=found["CategoryCode"],
                        price=float(found["UnitPriceGBP"]),
                        qty=1,
                    )
                ],
                country=country,
                is_peak_season=is_peak_season,
                top_k=3,
                log_to_db=False,
            )
        )
        return {
            "product": found,
            "frequently_bought_together": ml["recommendations"],
            "ml_score": ml,
        }

    def smart_search(
        self,
        query: str,
        country: str = "United Kingdom",
        is_peak_season: bool = True,
    ) -> dict:
        if query.strip():
            _, results = product_repo.list_products(search=query, limit=24, offset=0)
        else:
            _, results = product_repo.list_products(is_addon=False, limit=8, offset=0)

        seed_items = [
            CartItemDTO(
                stockCode=p["StockCode"],
                category=p["CategoryCode"],
                price=float(p["UnitPriceGBP"]),
                qty=1,
            )
            for p in results[:3]
        ]
        ml = ml_inference_service.predict(
            ContextRequestDTO(
                flow_type="SEARCH",
                items=seed_items,
                country=country,
                is_peak_season=is_peak_season,
                top_k=3,
                log_to_db=False,
            )
        )
        return {
            "query": query,
            "results": results,
            "cross_sell_complements": ml["recommendations"],
            "cell_key": ml["cell_key"],
        }


product_service = ProductService()
