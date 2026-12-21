"""Slim shim entrypoint — ủy quyền toàn bộ sang kiến trúc MVC + Service trong backend/main.py."""

import uvicorn
from backend.core.config import API_HOST, API_PORT, DB_NAME
from backend.core.database import db_manager
from backend.main import app  # noqa: F401


if __name__ == "__main__":
    print(f"[MVC-BACKEND] SQL Server connected: {db_manager.is_connected} (DB={DB_NAME})")
    print(f"[MVC-BACKEND] Swagger UI: http://{API_HOST}:{API_PORT}/docs")
    uvicorn.run(app, host=API_HOST, port=API_PORT, reload=False)
