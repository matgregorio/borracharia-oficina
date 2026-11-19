from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.auth.dependencies import get_current_user, require_unit_access
from app.core.units.models import Unit
from app.core.units.schemas import UnitResponse
from app.core.users.models import User, UserRole
from app.database import get_db

router = APIRouter(prefix="/api/v1/units", tags=["Units"])


@router.get("", response_model=list[UnitResponse])
def list_units(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[UnitResponse]:
    query = db.query(Unit).filter(Unit.is_active.is_(True)).order_by(Unit.slug.asc())
    if current_user.role == UserRole.EMPLOYEE.value:
        query = query.filter(Unit.id == current_user.unit_id)
    units = query.all()
    return [UnitResponse.model_validate(unit) for unit in units]


@router.get("/{unit_id}", response_model=UnitResponse)
def get_unit(unit: Unit = Depends(require_unit_access)) -> UnitResponse:
    return UnitResponse.model_validate(unit)
