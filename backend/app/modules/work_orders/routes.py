from typing import Any
import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_module_enabled
from app.core.users.models import User, UserRole
from app.database import get_db
from app.modules.work_orders.models import WorkOrderStatus
from app.modules.work_orders.schemas import (
    PaginatedWorkOrdersResponse,
    WorkOrderChecklistResponse,
    WorkOrderChecklistSaveRequest,
    WorkOrderCreateRequest,
    WorkOrderEmployeeResponse,
    WorkOrderItemCreateRequest,
    WorkOrderOwnerResponse,
    WorkOrderStatusUpdateRequest,
    WorkOrderUpdateRequest,
)
from app.modules.work_orders.service import work_order_service

router = APIRouter(
    prefix="/api/v1/units/{unit_id}/work-orders",
    tags=["WorkOrders"],
    dependencies=[Depends(require_module_enabled("work_orders"))],
)


@router.get("", response_model=PaginatedWorkOrdersResponse)
def list_work_orders(
    unit_id: uuid.UUID,
    search: str | None = Query(None, description="Busca por placa, cliente ou número"),
    status_filter: WorkOrderStatus | None = Query(None, alias="status"),
    client_id: uuid.UUID | None = Query(None),
    vehicle_id: uuid.UUID | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    items, total = work_order_service.list_work_orders(
        db=db,
        unit_id=unit_id,
        is_owner=is_owner,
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
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def create_work_order(
    unit_id: uuid.UUID,
    payload: WorkOrderCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.create_work_order(
        db=db,
        unit_id=unit_id,
        payload=payload,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )


@router.get(
    "/{id}",
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def get_work_order(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.get_work_order(
        db=db, unit_id=unit_id, work_order_id=id, is_owner=is_owner
    )


@router.patch(
    "/{id}",
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def update_work_order(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: WorkOrderUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.update_work_order(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
        payload=payload,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )


@router.patch(
    "/{id}/status",
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def update_work_order_status(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: WorkOrderStatusUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.update_status(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
        payload=payload,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )


@router.post(
    "/{id}/items",
    status_code=status.HTTP_201_CREATED,
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def add_work_order_item(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: WorkOrderItemCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.add_item(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
        payload=payload,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )


@router.delete(
    "/{id}/items/{item_id}",
    response_model=WorkOrderOwnerResponse | WorkOrderEmployeeResponse,
)
def remove_work_order_item(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    is_owner = UserRole.is_owner_or_above(current_user.role)
    return work_order_service.remove_item(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
        item_id=item_id,
        actor_user_id=current_user.id,
        is_owner=is_owner,
    )


@router.get(
    "/{id}/checklist",
    response_model=WorkOrderChecklistResponse,
)
def get_work_order_checklist(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return work_order_service.get_checklist(
        db=db, unit_id=unit_id, work_order_id=id
    )


@router.put(
    "/{id}/checklist",
    response_model=WorkOrderChecklistResponse,
)
def save_work_order_checklist(
    unit_id: uuid.UUID,
    id: uuid.UUID,
    payload: WorkOrderChecklistSaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Any:
    return work_order_service.save_checklist(
        db=db,
        unit_id=unit_id,
        work_order_id=id,
        payload=payload,
        actor_user_id=current_user.id,
    )
