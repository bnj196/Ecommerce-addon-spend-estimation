"""Cấu hình trung tâm cho toàn bộ backend NoelCraft AI."""

import os

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MODELS_DIR = os.path.join(BASE_DIR, "models", "expanded")
CATALOG_JSON = os.path.join(BASE_DIR, "frontend", "src", "data", "catalog.json")

GBP_TO_VND = 32000
API_HOST = os.getenv("API_HOST", "0.0.0.0")
API_PORT = int(os.getenv("API_PORT", "8000"))

DB_NAME = os.getenv("DB_NAME", "NoelCraftCrossSellDB")
DB_USER = os.getenv("DB_USER", "")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")
DB_DRIVER = os.getenv("DB_DRIVER", "")
DB_SERVER = os.getenv("DB_SERVER", "")
