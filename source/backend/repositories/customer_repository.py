"""Repository truy xuất bảng Customers & UserBehaviorEvents."""

from __future__ import annotations

from typing import Optional
from backend.core.database import db_manager


class CustomerRepository:
    def list_customers(self) -> tuple[str, list[dict]]:
        if not db_manager.is_connected:
            return "fallback", []
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT CustomerId, ExternalCode, FullName, Email, Country, IsUK,
                       PriorOrders, CAST(PriorAvgSpend AS FLOAT) AS PriorAvgSpend, PreferredCats
                FROM dbo.Customers
                ORDER BY CustomerId
                """
            )
            return "sqlserver", db_manager.rows_to_dicts(cur)

    def log_event(
        self,
        customer_id: int,
        session_id: str,
        event_type: str,
        stock_code: Optional[str] = None,
        search_keyword: Optional[str] = None,
    ) -> bool:
        if not db_manager.is_connected:
            return False
        with db_manager.connection() as conn:
            cur = conn.cursor()
            pid = None
            if stock_code:
                cur.execute("SELECT ProductId FROM dbo.Products WHERE StockCode = ?", stock_code)
                row = cur.fetchone()
                pid = int(row[0]) if row else None
            cur.execute(
                """
                INSERT INTO dbo.UserBehaviorEvents (CustomerId, SessionId, EventType, ProductId, SearchKeyword)
                VALUES (?, ?, ?, ?, ?)
                """,
                customer_id, session_id, event_type, pid, search_keyword,
            )
            conn.commit()
        return True

    def get_session_events(self, session_id: str) -> list[dict]:
        if not db_manager.is_connected:
            return []
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT e.EventId, e.EventType, p.StockCode, p.NameVi, e.SearchKeyword, e.EventTime
                FROM dbo.UserBehaviorEvents e
                LEFT JOIN dbo.Products p ON p.ProductId = e.ProductId
                WHERE e.SessionId = ?
                ORDER BY e.EventTime ASC
                """,
                session_id,
            )
            return db_manager.rows_to_dicts(cur)


customer_repo = CustomerRepository()
