"""
Mô-đun kết nối Microsoft SQL Server (SSMS) cho NoelCraft AI Backend.
Hỗ trợ cấu hình qua biến môi trường:
  - DB_SERVER   (mặc định tự thử: localhost, .\SQLEXPRESS, (localdb)\MSSQLLocalDB)
  - DB_NAME     (mặc định: NoelCraftCrossSellDB)
  - DB_DRIVER   (mặc định: ODBC Driver 18 for SQL Server, fallback 17)
  - DB_USER / DB_PASSWORD (để trống nếu dùng Windows Authentication)
"""

from __future__ import annotations

import os
from contextlib import contextmanager
from typing import Any, Generator, Optional

try:
    import pyodbc
except ImportError:
    pyodbc = None


DB_NAME = os.getenv("DB_NAME", "NoelCraftCrossSellDB")
DB_USER = os.getenv("DB_USER", "")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_DRIVER = os.getenv("DB_DRIVER", "")
DB_SERVER = os.getenv("DB_SERVER", "")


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
    if DB_USER and DB_PASSWORD:
        auth = f"UID={DB_USER};PWD={DB_PASSWORD};"
    else:
        auth = "Trusted_Connection=yes;"
    extra = "TrustServerCertificate=yes;" if "18" in driver or "17" in driver else ""
    return base + auth + extra


def detect_working_conn_str() -> Optional[str]:
    """Tự động phát hiện SQL Server instance đang hoạt động trên máy."""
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


ACTIVE_CONN_STR: Optional[str] = detect_working_conn_str()


def is_db_connected() -> bool:
    return ACTIVE_CONN_STR is not None and pyodbc is not None


def refresh_connection() -> bool:
    global ACTIVE_CONN_STR
    ACTIVE_CONN_STR = detect_working_conn_str()
    return is_db_connected()


@contextmanager
def get_conn() -> Generator[Any, None, None]:
    if not ACTIVE_CONN_STR or pyodbc is None:
        raise RuntimeError("Chưa kết nối được SQL Server (NoelCraftCrossSellDB).")
    conn = pyodbc.connect(ACTIVE_CONN_STR, timeout=5)
    try:
        yield conn
    finally:
        conn.close()


def rows_to_dicts(cursor) -> list[dict]:
    cols = [col[0] for col in cursor.description]
    return [dict(zip(cols, row)) for row in cursor.fetchall()]
