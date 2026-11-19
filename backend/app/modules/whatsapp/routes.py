from typing import Any
import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_module_enabled
from app.core.users.models import User
from app.database import get_db
from app.modules.whatsapp.schemas import (
    PaginatedWhatsAppMessagesResponse,
    WhatsAppGenerateRequest,
    WhatsAppMessageResponse,
)
from app.modules.whatsapp.service import whatsapp_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/whatsapp",
    tags=["WhatsApp"],
    dependencies=[Depends(require_module_enabled("whatsapp"))],
)


@router.get("/messages", response_model=PaginatedWhatsAppMessagesResponse)
def list_whatsapp_messages(
    unit_id: uuid.UUID,
    reference_type: str | None = Query(None),
    reference_id: uuid.UUID | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    items, total = whatsapp_service.list_messages(
        db=db,
        unit_id=unit_id,
        reference_type=reference_type,
        reference_id=reference_id,
        page=page,
        page_size=page_size,
    )
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post(
    "/messages",
    status_code=status.HTTP_201_CREATED,
    response_model=WhatsAppMessageResponse,
)
def generate_whatsapp_message(
    unit_id: uuid.UUID,
    payload: WhatsAppGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return whatsapp_service.generate_message(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=current_user.id,
    )
