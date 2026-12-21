"""Quản lý kết nối Microsoft SQL Server (SSMS) bằng pyodbc."""

from __future__ import annotations

from contextlib import contextmanager
from typing import Any, Generator, Optional

from backend.core.config import DB_DRIVER, DB_NAME, DB_PASSWORD, DB_SERVER, DB_USER

try:
    import pyodbc
except ImportError:
    pyodbc = None


def _pick_driver() -> str:
    if DB_DRIVER:
        return DB_DRIVER
    if pyodbc is None:
        return "ODBC Driver 18 for SQL Server"
    available = set(pyodbc.drivers())
    for candidate in (
        "ODBC Driver 18 for SQL Server",
        "ODBC Driver 17 for SQL Server",
        "SQL Server",
    ):
        if candidate in available:
            return candidate
    return "SQL Server"


def _build_conn_str(server: str) -> str:
    driver = _pick_driver()
    base = f"DRIVER={{{driver}}};SERVER={server};DATABASE={DB_NAME};"
    auth = f"UID={DB_USER};PWD={DB_PASSWORD};" if (DB_USER and DB_PASSWORD) else "Trusted_Connection=yes;"
    extra = "TrustServerCertificate=yes;" if ("18" in driver or "17" in driver) else ""
    return base + auth + extra


def detect_working_conn_str() -> Optional[str]:
    if pyodbc is None:
        return None
    candidates = [DB_SERVER] if DB_SERVER else [
        "localhost",
        r".\SQLEXPRESS",
        r"(localdb)\MSSQLLocalDB",
    ]
    for srv in candidates:
        if not srv:
            continue
        conn_str = _build_conn_str(srv)
        try:
            conn = pyodbc.connect(conn_str, timeout=2)
            conn.close()
            return conn_str
        except Exception:
            continue
    return None


class DatabaseManager:
    """Singleton quản lý trạng thái kết nối SQL Server."""

    def __init__(self) -> None:
        self._conn_str: Optional[str] = detect_working_conn_str()

    @property
    def is_connected(self) -> bool:
        return self._conn_str is not None and pyodbc is not None

    def refresh(self) -> bool:
        self._conn_str = detect_working_conn_str()
        return self.is_connected

    @contextmanager
    def connection(self) -> Generator[Any, None, None]:
        if not self._conn_str or pyodbc is None:
            raise RuntimeError(f"Chưa kết nối được SQL Server ({DB_NAME}).")
        conn = pyodbc.connect(self._conn_str, timeout=5)
        try:
            yield conn
        finally:
            conn.close()

    @staticmethod
    def rows_to_dicts(cursor) -> list[dict]:
        cols = [col[0] for col in cursor.description]
        return [dict(zip(cols, row)) for row in cursor.fetchall()]


db_manager = DatabaseManager()
