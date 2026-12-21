"""Service kiểm tra phiên bản ứng dụng & Force Update / Maintenance Mode."""

from __future__ import annotations

from backend.core.database import db_manager
from backend.models.schemas import AppVersionUpdateDTO
from backend.repositories.app_version_repository import app_version_repo


class AppVersionService:
    def check_version(self, platform: str = "android", build_code: int = 1) -> dict:
        if not db_manager.is_connected:
            return {
                "platform": platform,
                "client_build_code": build_code,
                "update_status": "UP_TO_DATE",
                "force_update": False,
                "is_maintenance": False,
                "source": "offline_fallback",
            }
        cfg = app_version_repo.get_by_platform(platform)
        if not cfg:
            return {
                "platform": platform,
                "client_build_code": build_code,
                "update_status": "UP_TO_DATE",
                "force_update": False,
                "is_maintenance": False,
            }

        is_maintenance = bool(cfg["IsMaintenance"])
        min_build = int(cfg["MinRequiredBuild"])
        curr_build = int(cfg["CurrentBuildCode"])
        force_flag = bool(cfg["ForceUpdate"])

        if is_maintenance:
            status = "MAINTENANCE"
            must_force = True
        elif build_code < min_build or (force_flag and build_code < curr_build):
            status = "FORCE_UPDATE"
            must_force = True
        elif build_code < curr_build:
            status = "OPTIONAL_UPDATE"
            must_force = False
        else:
            status = "UP_TO_DATE"
            must_force = False

        return {
            "platform": cfg["Platform"],
            "client_build_code": build_code,
            "current_version": cfg["CurrentVersion"],
            "current_build_code": curr_build,
            "min_required_version": cfg["MinRequiredVersion"],
            "min_required_build": min_build,
            "update_status": status,
            "force_update": must_force,
            "is_maintenance": is_maintenance,
            "update_title": cfg["UpdateTitle"],
            "update_message": cfg["UpdateMessage"],
            "download_url": cfg["DownloadUrl"],
        }

    def update_config(self, dto: AppVersionUpdateDTO) -> dict:
        if not db_manager.is_connected:
            raise ConnectionError("SQL Server chưa kết nối.")
        return app_version_repo.upsert_config(dto)


app_version_service = AppVersionService()
