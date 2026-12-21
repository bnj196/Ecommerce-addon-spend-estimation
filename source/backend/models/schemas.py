"""Pydantic Models (DTOs / Request-Response Schemas) cho toàn bộ hệ thống."""

from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field


class CartItemDTO(BaseModel):
    stockCode: str = ""
    category: str = "OTHER"
    price: float = 0.0
    qty: int = Field(default=1, ge=1)


class ContextRequestDTO(BaseModel):
    customer_id: Optional[int] = None
    flow_type: str = "CONTEXTUAL"
    items: List[CartItemDTO] = Field(default_factory=list)
    country: str = "United Kingdom"
    hour_of_day: int = 14
    day_of_week: int = 2
    month: int = 11
    is_peak_season: bool = True
    is_returning: bool = False
    prior_orders: int = 0
    prior_avg_spend: float = 0.0
    recency_days: float = 0.0
    top_k: int = 6
    log_to_db: bool = True


class CartUpsertDTO(BaseModel):
    stock_code: str
    quantity: int = Field(default=1, ge=1)
    variant_label: str = "Tiêu chuẩn"
    unit_price_gbp: Optional[float] = Field(default=None, gt=0, allow_inf_nan=False)


class CartQtyPatchDTO(BaseModel):
    quantity: int = Field(..., ge=0)


class OrderCreateDTO(BaseModel):
    customer_id: int
    country: str = "United Kingdom"
    items: List[CartItemDTO] = Field(min_length=1)
    discount_gbp: float = Field(default=0, ge=0, allow_inf_nan=False)


class PostPurchaseUpsellDTO(BaseModel):
    addon_stock_code: str
    discount_pct: float = Field(default=20, ge=20, le=20)


class RecFeedbackDTO(BaseModel):
    prediction_id: int
    stock_code: str
    is_clicked: bool = False
    is_accepted: bool = False


class BehaviorEventDTO(BaseModel):
    customer_id: int
    session_id: str
    event_type: str
    stock_code: Optional[str] = None
    search_keyword: Optional[str] = None


class RegisterDTO(BaseModel):
    username: str = Field(..., min_length=3, max_length=60)
    password: str = Field(..., min_length=6, max_length=128)
    full_name: str = Field(..., min_length=2, max_length=120)
    email: Optional[str] = None
    phone: Optional[str] = None
    country: str = "United Kingdom"


class LoginDTO(BaseModel):
    username: str
    password: str
    device_info: Optional[str] = "Mobile App"


class AppVersionUpdateDTO(BaseModel):
    platform: str = "android"  # android | ios | web
    current_version: str = "1.0.0"
    current_build_code: int = Field(default=1, ge=1)
    min_required_version: str = "1.0.0"
    min_required_build: int = Field(default=1, ge=1)
    force_update: bool = False
    is_maintenance: bool = False
    update_title: str = "Đã có phiên bản mới!"
    update_message: str = "Vui lòng cập nhật ứng dụng để sử dụng tính năng mới."
    download_url: str = "http://192.168.1.4:8000/NoelCraft-AI-Client.apk"
