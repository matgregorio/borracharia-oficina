from fastapi import APIRouter, Depends, Query, Request, status
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.auth.dependencies import get_current_user, require_owner
from app.core.exceptions import AppException
from app.core.payment_methods.models import PaymentMethod
from app.core.payment_methods.schemas import (
    PaymentMethodCreateRequest,
    PaymentMethodResponse,
)
from app.core.users.models import User
from app.database import get_db

router = APIRouter(prefix="/api/v1/payment-methods", tags=["PaymentMethods"])


@router.get("", response_model=list[PaymentMethodResponse])
def list_payment_methods(
    active_only: bool = Query(default=True),
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[PaymentMethodResponse]:
    query = db.query(PaymentMethod)
    if active_only:
        query = query.filter(PaymentMethod.is_active.is_(True))
    items = query.order_by(PaymentMethod.name.asc()).all()
    return [PaymentMethodResponse.model_validate(item) for item in items]


@router.post(
    "", response_model=PaymentMethodResponse, status_code=status.HTTP_201_CREATED
)
def create_payment_method(
    payload: PaymentMethodCreateRequest,
    request: Request,
    actor: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> PaymentMethodResponse:
    existing = (
        db.query(PaymentMethod).filter(PaymentMethod.code == payload.code).first()
    )
    if existing is not None:
        raise AppException(
            status_code=status.HTTP_409_CONFLICT,
            code="PAYMENT_METHOD_EXISTS",
            message="Código de forma de pagamento já existe.",
        )

    item = PaymentMethod(code=payload.code, name=payload.name, is_active=True)
    db.add(item)
    db.flush()

    log_audit(
        db,
        user_id=actor.id,
        action="PAYMENT_METHOD_CREATED",
        entity_type="payment_method",
        entity_id=item.id,
        ip_address=request.client.host if request.client else None,
        details={"code": item.code, "name": item.name},
    )
    db.commit()
    db.refresh(item)
    return PaymentMethodResponse.model_validate(item)
