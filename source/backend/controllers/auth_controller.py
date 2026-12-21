"""Controller xác thực: Register, Login, Me, Logout."""

from typing import Optional
from fastapi import Depends, APIRouter, Header, HTTPException
from backend.models.schemas import LoginDTO, RegisterDTO
from backend.services.auth_service import auth_service

router = APIRouter(prefix="/api/auth", tags=["Auth"])


def _extract_token(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Thiếu header Authorization.")
    if authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    return authorization.strip()


@router.post("/register")
def register(body: RegisterDTO):
    try:
        return auth_service.register(body)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))


@router.post("/login")
def login(body: LoginDTO):
    try:
        return auth_service.login(body)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=401, detail=str(e))


@router.get("/me")
def get_me(authorization: Optional[str] = Header(default=None)):
    token = _extract_token(authorization)
    try:
        user = auth_service.get_current_user(token)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
    if not user:
        raise HTTPException(status_code=401, detail="Phiên đăng nhập hết hạn hoặc không hợp lệ.")
    return {"user": user}


@router.post("/logout")
def logout(authorization: Optional[str] = Header(default=None)):
    token = _extract_token(authorization)
    try:
        return auth_service.logout(token)
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))

def current_user(authorization: Optional[str] = Header(default=None)):
    return get_me(authorization)["user"]


def check_owner(customer_id: int, user: dict):
    if customer_id != user["CustomerId"]:
        raise HTTPException(403, "Tài khoản không khớp với phiên đăng nhập.")


def require_admin(user=Depends(current_user)):
    if user["Role"] != "ADMIN":
        raise HTTPException(403, "Chỉ dành cho quản trị viên.")
