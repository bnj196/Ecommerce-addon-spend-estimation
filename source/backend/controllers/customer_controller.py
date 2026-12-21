"""Controller khách hàng & ghi nhận chuỗi hành vi (Sequential A→B→C→D)."""

from backend.controllers.auth_controller import current_user, check_owner, require_admin
from fastapi import Depends, APIRouter
from backend.models.schemas import BehaviorEventDTO
from backend.repositories.customer_repository import customer_repo

router = APIRouter(prefix="/api", tags=["Customers & Events"])


@router.get("/customers")
def list_customers(admin=Depends(require_admin)):
    source, items = customer_repo.list_customers()
    return {"source": source, "items": items}


@router.post("/events")
def log_event(body: BehaviorEventDTO, user=Depends(current_user)):
    check_owner(body.customer_id, user)
    logged = customer_repo.log_event(
        customer_id=body.customer_id,
        session_id=body.session_id,
        event_type=body.event_type,
        stock_code=body.stock_code,
        search_keyword=body.search_keyword,
    )
    return {"logged": logged}


@router.get("/events/{session_id}")
def get_session_events(session_id: str, admin=Depends(require_admin)):
    return {"session_id": session_id, "events": customer_repo.get_session_events(session_id)}
