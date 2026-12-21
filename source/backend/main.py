"""
Entrypoint ứng dụng FastAPI theo kiến trúc MVC + Service Layer.
Chạy:
    .venv\\Scripts\\python.exe -m backend.main
hoặc:
    .venv\\Scripts\\python.exe api_server.py
"""

from __future__ import annotations

import os
import sys
import warnings

warnings.filterwarnings("ignore")

if sys.platform == "win32":
    import io
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding="utf-8", errors="replace")
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding="utf-8", errors="replace")

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.controllers import (
    app_version_controller,
    auth_controller,
    cart_controller,
    cross_sell_controller,
    customer_controller,
    order_controller,
    product_controller,
    system_controller,
)
from backend.core.config import API_HOST, API_PORT, DB_NAME
from backend.core.database import db_manager


def create_app() -> FastAPI:
    app = FastAPI(
        title="NoelCraft AI — MVC + Service Backend",
        description=(
            "Kiến trúc phân lớp rõ ràng: Core / Models / Repositories / Services / Controllers.\n"
            "Kết nối SQL Server (NoelCraftCrossSellDB) và 4 mô hình ML thật "
            "(Two-Part, Tobit, OLS, Multi-Label L2 Logistic Recommender)."
        ),
        version="3.0.0",
    )
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Mount MVC Controllers
    app.include_router(system_controller.router)
    app.include_router(auth_controller.router)
    app.include_router(app_version_controller.router)
    app.include_router(product_controller.router)
    app.include_router(customer_controller.router)
    app.include_router(cart_controller.router)
    app.include_router(order_controller.router)
    app.include_router(cross_sell_controller.router)

    return app


app = create_app()


if __name__ == "__main__":
    print(f"[MVC-BACKEND] SQL Server connected: {db_manager.is_connected} (DB={DB_NAME})")
    print(f"[MVC-BACKEND] Swagger UI: http://{API_HOST}:{API_PORT}/docs")
    uvicorn.run(app, host=API_HOST, port=API_PORT, reload=False)
