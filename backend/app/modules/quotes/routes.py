from typing import Any
import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_module_enabled
from app.core.users.models import User, UserRole
from app.database import get_db
from app.modules.quotes.models import QuoteStatus
from app.modules.quotes.schemas import (
    PaginatedQuotesResponse,
    QuoteCreateRequest,
    QuoteResponse,
    QuoteUpdateRequest,
)
from app.modules.quotes.service import quote_service
from app.modules.work_orders.schemas import WorkOrderEmployeeResponse, WorkOrderOwnerResponse

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/quotes",
    tags=["Quotes"],
    dependencies=[Depends(require_module_enabled("quotes"))],
)


@router.get("", response_model=PaginatedQuotesResponse)
def list_quotes(
    unit_id: uuid.UUID,
    search: str | None = Query(None, description="Busca por placa, cliente ou número"),
    status_filter: QuoteStatus | None = Query(None, alias="status"),
    client_id: uuid.UUID | None = Query(None),
    vehicle_id: uuid.UUID | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    items, total = quote_service.list_quotes(
        db=db,
        unit_id=unit_id,
        search=search,
        status=status_filter,
        client_id=client_id,
        vehicle_id=vehicle_id,
        page=page,
        page_size=page_size,
    )
    return {"items": items, "total": total, "page": page, "page_size": page_size}


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=QuoteResponse,
)
def create_quote(
    unit_id: uuid.UUID,
    payload: QuoteCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return quote_service.create_quote(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=current_user.id,
    )


@router.get(
    "/{id}",
    response_model=QuoteResponse,
)
def get_quote(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return quote_service.get_quote(db=db, unit_id=unit_id, quote_id=id)


@router.patch(
    "/{id}",
    response_model=QuoteResponse,
)
def update_quote(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: QuoteUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return quote_service.update_quote(
        db=db,
        unit_id=unit_id,
        quote_id=id,
        payload=payload,
        actor_user_id=current_user.id,
    )


@router.post(
    "/{id}/convert-to-work-order",
    status_code=status.HTTP_201_CREATED,
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def convert_quote_to_work_order(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return quote_service.convert_to_work_order(
        db=db,
        unit_id=unit_id,
        quote_id=id,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )
