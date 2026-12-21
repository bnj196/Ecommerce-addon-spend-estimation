"""
Standalone Backend Service Launcher (FastAPI + SQL Server + Two-Part AI).
Run:
    .venv\\Scripts\\python.exe run_backend.py
"""

import uvicorn
from backend.core.config import API_HOST, API_PORT


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host=API_HOST, port=API_PORT, reload=True)
