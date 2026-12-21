"""Repository xác thực tài khoản (dbo.Customers) & phiên đăng nhập (dbo.UserSessions)."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Optional
from backend.core.database import db_manager


class AuthRepository:
    def get_by_username(self, username: str) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT CustomerId, Username, PasswordHash, FullName, Email, Phone,
                       Country, Role, IsActive, PriorOrders,
                       CAST(PriorAvgSpend AS FLOAT) AS PriorAvgSpend,
                       PreferredCats, LastLoginAt
                FROM dbo.Customers
                WHERE Username = ? OR Email = ?
                """,
                username, username,
            )
            rows = db_manager.rows_to_dicts(cur)
            return rows[0] if rows else None

    def create_user(
        self,
        username: str,
        password_hash: str,
        full_name: str,
        email: Optional[str],
        phone: Optional[str],
        country: str,
    ) -> dict:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO dbo.Customers (Username, PasswordHash, FullName, Email, Phone, Country, Role, IsActive)
                OUTPUT INSERTED.CustomerId
                VALUES (?, ?, ?, ?, ?, ?, 'CUSTOMER', 1)
                """,
                username, password_hash, full_name, email, phone, country,
            )
            cid = int(cur.fetchone()[0])
            conn.commit()
        return self.get_by_id(cid)  # type: ignore[return-value]

    def get_by_id(self, customer_id: int) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT CustomerId, Username, FullName, Email, Phone, Country,
                       Role, IsActive, PriorOrders,
                       CAST(PriorAvgSpend AS FLOAT) AS PriorAvgSpend,
                       PreferredCats, LastLoginAt
                FROM dbo.Customers
                WHERE CustomerId = ?
                """,
                customer_id,
            )
            rows = db_manager.rows_to_dicts(cur)
            return rows[0] if rows else None

    def create_session(
        self,
        token: str,
        customer_id: int,
        device_info: Optional[str],
        ttl_days: int = 7,
    ) -> datetime:
        expires_at = datetime.now() + timedelta(days=ttl_days)
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                INSERT INTO dbo.UserSessions (SessionToken, CustomerId, DeviceInfo, ExpiresAt, IsRevoked)
                VALUES (?, ?, ?, ?, 0)
                """,
                token, customer_id, device_info, expires_at,
            )
            cur.execute(
                "UPDATE dbo.Customers SET LastLoginAt = SYSDATETIME() WHERE CustomerId = ?",
                customer_id,
            )
            conn.commit()
        return expires_at

    def get_session_user(self, token: str) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT c.CustomerId, c.Username, c.FullName, c.Email, c.Phone,
                       c.Country, c.Role, c.IsActive, c.PriorOrders,
                       CAST(c.PriorAvgSpend AS FLOAT) AS PriorAvgSpend,
                       c.PreferredCats, s.ExpiresAt,
                       COALESCE(DATEDIFF(day, c.LastOrderDate, SYSDATETIME()), 0) AS RecencyDays
                FROM dbo.UserSessions s
                INNER JOIN dbo.Customers c ON c.CustomerId = s.CustomerId
                WHERE s.SessionToken = ? AND s.IsRevoked = 0 AND s.ExpiresAt > SYSDATETIME() AND c.IsActive = 1
                """,
                token,
            )
            rows = db_manager.rows_to_dicts(cur)
            return rows[0] if rows else None

    def revoke_session(self, token: str) -> None:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                "UPDATE dbo.UserSessions SET IsRevoked = 1 WHERE SessionToken = ?",
                token,
            )
            conn.commit()


auth_repo = AuthRepository()
