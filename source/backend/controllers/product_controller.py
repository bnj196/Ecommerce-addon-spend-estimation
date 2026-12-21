"""Controller sản phẩm & tìm kiếm thông minh."""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from backend.services.product_service import product_service

router = APIRouter(prefix="/api", tags=["Catalog"])


@router.get("/products")
def list_products(
    category: Optional[str] = None,
    is_addon: Optional[bool] = None,
    search: Optional[str] = None,
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
):
    return product_service.list_products(
        category=category, is_addon=is_addon, search=search, limit=limit, offset=offset
    )


@router.get("/products/{stock_code}")
def get_product_detail(
    stock_code: str,
    country: str = "United Kingdom",
    is_peak_season: bool = True,
):
    data = product_service.get_detail_with_fbt(
        stock_code=stock_code, country=country, is_peak_season=is_peak_season
    )
    if not data:
        raise HTTPException(status_code=404, detail=f"Không tìm thấy SKU {stock_code}")
    return data


@router.get("/search")
def smart_search(
    q: str = "",
    country: str = "United Kingdom",
    is_peak_season: bool = True,
):
    return product_service.smart_search(query=q, country=country, is_peak_season=is_peak_season)
