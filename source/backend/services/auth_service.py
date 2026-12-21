"""Service xác thực: PBKDF2-SHA256 hashing, Register, Login, Session Token, Logout."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from typing import Optional

from backend.core.database import db_manager
from backend.models.schemas import LoginDTO, RegisterDTO
from backend.repositories.auth_repository import auth_repo


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: Optional[str]) -> bool:
    if not stored or "$" not in stored:
        return False
    salt, expected_hex = stored.split("$", 1)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return hmac.compare_digest(dk.hex(), expected_hex)


class AuthService:
    def _ensure_db(self) -> None:
        if not db_manager.is_connected:
            raise ConnectionError("SQL Server chưa kết nối.")

    def register(self, dto: RegisterDTO) -> dict:
        self._ensure_db()
        if auth_repo.get_by_username(dto.username.strip()) or (dto.email and auth_repo.get_by_username(dto.email.strip())):
            raise ValueError("Tên đăng nhập hoặc email đã tồn tại.")
        pw_hash = hash_password(dto.password)
        user = auth_repo.create_user(
            username=dto.username.strip(),
            password_hash=pw_hash,
            full_name=dto.full_name.strip(),
            email=dto.email.strip() if dto.email else None,
            phone=dto.phone.strip() if dto.phone else None,
            country=dto.country,
        )
        token = secrets.token_urlsafe(48)
        expires_at = auth_repo.create_session(token, int(user["CustomerId"]), "Register Auto-Login")
        return {"token": token, "expires_at": expires_at.isoformat(), "user": user}

    def login(self, dto: LoginDTO) -> dict:
        self._ensure_db()
        rec = auth_repo.get_by_username(dto.username.strip())
        if not rec or not verify_password(dto.password, rec.get("PasswordHash")):
            raise PermissionError("Sai tên đăng nhập hoặc mật khẩu.")
        if not rec.get("IsActive", True):
            raise PermissionError("Tài khoản đã bị khóa.")
        token = secrets.token_urlsafe(48)
        expires_at = auth_repo.create_session(token, int(rec["CustomerId"]), dto.device_info)
        rec.pop("PasswordHash", None)
        return {"token": token, "expires_at": expires_at.isoformat(), "user": rec}

    def get_current_user(self, token: str) -> Optional[dict]:
        self._ensure_db()
        return auth_repo.get_session_user(token)

    def logout(self, token: str) -> dict:
        self._ensure_db()
        auth_repo.revoke_session(token)
        return {"logged_out": True}


auth_service = AuthService()
