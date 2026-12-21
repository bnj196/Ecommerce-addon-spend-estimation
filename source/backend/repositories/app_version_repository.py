"""Repository quản lý cấu hình phiên bản & Force Update (dbo.AppVersions)."""

from __future__ import annotations

from typing import Optional
from backend.core.database import db_manager
from backend.models.schemas import AppVersionUpdateDTO


class AppVersionRepository:
    def get_by_platform(self, platform: str) -> Optional[dict]:
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                SELECT AppVersionId, Platform, CurrentVersion, CurrentBuildCode,
                       MinRequiredVersion, MinRequiredBuild, ForceUpdate, IsMaintenance,
                       UpdateTitle, UpdateMessage, DownloadUrl, UpdatedAt
                FROM dbo.AppVersions
                WHERE Platform = ?
                """,
                platform.lower(),
            )
            rows = db_manager.rows_to_dicts(cur)
            return rows[0] if rows else None

    def upsert_config(self, dto: AppVersionUpdateDTO) -> dict:
        platform = dto.platform.lower()
        with db_manager.connection() as conn:
            cur = conn.cursor()
            cur.execute(
                """
                MERGE dbo.AppVersions AS tgt
                USING (SELECT ? AS Platform) AS src
                ON tgt.Platform = src.Platform
                WHEN MATCHED THEN
                    UPDATE SET
                        CurrentVersion     = ?,
                        CurrentBuildCode   = ?,
                        MinRequiredVersion = ?,
                        MinRequiredBuild   = ?,
                        ForceUpdate        = ?,
                        IsMaintenance      = ?,
                        UpdateTitle        = ?,
                        UpdateMessage      = ?,
                        DownloadUrl        = ?,
                        UpdatedAt          = SYSDATETIME()
                WHEN NOT MATCHED THEN
                    INSERT (Platform, CurrentVersion, CurrentBuildCode, MinRequiredVersion, MinRequiredBuild,
                            ForceUpdate, IsMaintenance, UpdateTitle, UpdateMessage, DownloadUrl)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
                """,
                platform,
                dto.current_version, dto.current_build_code, dto.min_required_version, dto.min_required_build,
                int(dto.force_update), int(dto.is_maintenance), dto.update_title, dto.update_message, dto.download_url,
                platform, dto.current_version, dto.current_build_code, dto.min_required_version, dto.min_required_build,
                int(dto.force_update), int(dto.is_maintenance), dto.update_title, dto.update_message, dto.download_url,
            )
            conn.commit()
        return self.get_by_platform(platform)  # type: ignore[return-value]


app_version_repo = AppVersionRepository()
