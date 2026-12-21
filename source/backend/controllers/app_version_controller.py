"""Controller kiểm tra phiên bản & Force Update."""

from backend.controllers.auth_controller import require_admin
from fastapi import Depends, APIRouter, HTTPException, Query
from backend.models.schemas import AppVersionUpdateDTO
from backend.services.app_version_service import app_version_service

router = APIRouter(prefix="/api/app", tags=["App Version / Force Update"])


@router.get("/version-check")
def version_check(
    platform: str = Query(default="android"),
    build_code: int = Query(default=1, ge=1),
):
    return app_version_service.check_version(platform=platform, build_code=build_code)


@router.put("/version-config")
def update_version_config(body: AppVersionUpdateDTO, admin=Depends(require_admin)):
    try:
        return {"status": "ok", "config": app_version_service.update_config(body)}
    except ConnectionError as e:
        raise HTTPException(status_code=503, detail=str(e))
