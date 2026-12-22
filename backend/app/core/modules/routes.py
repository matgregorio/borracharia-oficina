from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.auth.dependencies import (
    get_current_user,
    require_super_admin,
    require_unit_access,
)
from app.core.modules.schemas import UnitModuleResponse, UnitModuleUpdateRequest
from app.core.modules.service import list_unit_modules, update_unit_module
from app.core.units.models import Unit
from app.core.users.models import User
from app.database import get_db

router = APIRouter(prefix="/api/v1/units/{unit_id}/modules", tags=["Modules"])


@router.get("", response_model=list[UnitModuleResponse])
def get_unit_modules(
    unit: Unit = Depends(require_unit_access),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UnitModuleResponse]:
    return list_unit_modules(db, unit=unit, current_user=current_user)


@router.patch("/{module_code}", response_model=UnitModuleResponse)
def patch_unit_module(
    module_code: str,
    payload: UnitModuleUpdateRequest,
    request: Request,
    unit: Unit = Depends(require_unit_access),
    actor: User = Depends(require_super_admin),
    db: Session = Depends(get_db),
) -> UnitModuleResponse:
    ip_address = request.client.host if request.client else None
    return update_unit_module(
        db,
        unit=unit,
        module_code=module_code,
        is_enabled=payload.is_enabled,
        actor=actor,
        ip_address=ip_address,
    )
