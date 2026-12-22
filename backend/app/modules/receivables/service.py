from datetime import date
from decimal import Decimal
import uuid

import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.clients.models import Client
from app.core.events.bus import event_bus
from app.core.exceptions import AppException
from app.core.users.models import User, UserRole
from app.core.utils import escape_like
from app.modules.cash_register.service import cash_register_service
from app.modules.receivables.models import (
    Receivable,
    ReceivablePayment,
    ReceivableStatus,
)
from app.modules.receivables.schemas import (
    CreateReceivablePaymentRequest,
    CreateReceivableRequest,
    ReceivablePaymentResponse,
    ReceivableResponse,
)


def format_decimal(value: Decimal | None) -> str:
    if value is None:
        return "0.00"
    return f"{value:.2f}"


class ReceivableService:
    """Serviço de gerenciamento de Fiado e Contas a Receber."""

    def serialize_payment(self, payment: ReceivablePayment) -> ReceivablePaymentResponse:
        return ReceivablePaymentResponse(
            id=payment.id,
            receivable_id=payment.receivable_id,
            amount=format_decimal(payment.amount),
            payment_method=payment.payment_method,
            notes=payment.notes,
            user_id=payment.created_by,
            created_at=payment.created_at,
        )

    def serialize_receivable(self, r: Receivable) -> ReceivableResponse:
        payments_dto = [self.serialize_payment(p) for p in r.payments]
        client_name = (
            r.client.full_name
            if r.client
            else (r.customer_name or "Cliente Avulso")
        )
        client_phone = r.client.phone if r.client else r.customer_phone

        return ReceivableResponse(
            id=r.id,
            unit_id=r.unit_id,
            client_id=r.client_id,
            client_name=client_name,
            client_phone=client_phone,
            original_amount=format_decimal(r.original_amount),
            current_balance=format_decimal(r.current_balance),
            status=ReceivableStatus(r.status),
            due_date=r.due_date,
            description=r.description,
            work_order_id=r.work_order_id,
            created_at=r.created_at,
            payments=payments_dto,
        )

    def list_receivables(
        self,
        db: Session,
        unit_id: uuid.UUID,
        status: ReceivableStatus | None = None,
        client_id: uuid.UUID | None = None,
        search: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[ReceivableResponse], int, Decimal]:
        query = (
            sa.select(Receivable)
            .outerjoin(Client, Receivable.client_id == Client.id)
            .where(Receivable.unit_id == unit_id)
        )

        if status:
            query = query.where(Receivable.status == status.value)
        if client_id:
            query = query.where(Receivable.client_id == client_id)

        if search and search.strip():
            clean = search.strip()
            escaped = escape_like(clean)
            like_pattern = f"%{escaped}%"
            query = query.where(
                sa.or_(
                    Client.full_name.ilike(like_pattern, escape="\\"),
                    Receivable.customer_name.ilike(like_pattern, escape="\\"),
                    Receivable.description.ilike(like_pattern, escape="\\"),
                )
            )

        # Total de títulos
        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        # Dívida acumulada total (saldo devedor da unidade em aberto)
        debt_query = sa.select(
            sa.func.coalesce(sa.func.sum(Receivable.current_balance), Decimal("0.00"))
        ).where(
            Receivable.unit_id == unit_id,
            Receivable.status.in_([ReceivableStatus.PENDING.value, ReceivableStatus.PARTIALLY_PAID.value]),
        )
        total_debt = db.execute(debt_query).scalar_one()

        limit = max(1, min(page_size, 100))
        offset = max(0, (page - 1) * limit)

        query = query.order_by(Receivable.created_at.desc()).offset(offset).limit(limit)
        results = db.execute(query).scalars().all()

        items = [self.serialize_receivable(r) for r in results]
        return items, int(total), total_debt

    def get_receivable(
        self,
        db: Session,
        unit_id: uuid.UUID,
        receivable_id: uuid.UUID,
    ) -> ReceivableResponse:
        r = db.execute(
            sa.select(Receivable).where(
                Receivable.unit_id == unit_id,
                Receivable.id == receivable_id,
            )
        ).scalar_one_or_none()

        if not r:
            raise AppException(
                status_code=404,
                code="RECEIVABLE_NOT_FOUND",
                message="Título de fiado não encontrado.",
            )
        return self.serialize_receivable(r)

    def create_receivable(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: CreateReceivableRequest,
        actor_user_id: uuid.UUID,
        is_owner: bool,
    ) -> ReceivableResponse:
        client = None
        if payload.client_id is not None:
            client = db.execute(
                sa.select(Client)
                .where(Client.id == payload.client_id)
                .with_for_update()
            ).scalar_one_or_none()

            if not client:
                raise AppException(
                    status_code=404,
                    code="CLIENT_NOT_FOUND",
                    message="Cliente não encontrado.",
                )

        amount = Decimal(payload.amount)
        approved_by = payload.approved_by

        if client is not None:
            # Checagem de limite de crédito apenas quando há cliente vinculado
            current_debt = self.get_client_debt(db, client.id)
            new_total_debt = current_debt + amount

            if is_owner:
                approved_by = actor_user_id
            elif client.credit_limit is not None:
                if new_total_debt > client.credit_limit:
                    if not approved_by:
                        raise AppException(
                            status_code=409,
                            code="CREDIT_LIMIT_EXCEEDED",
                            message=(
                                f"Limite de crédito do cliente (R$ {client.credit_limit:.2f}) excedido. "
                                f"Dívida total ficaria em R$ {new_total_debt:.2f}."
                            ),
                        )
                    approver = db.execute(
                        sa.select(User).where(User.id == approved_by)
                    ).scalar_one_or_none()
                    if not approver or not UserRole.is_owner_or_above(approver.role) or not approver.is_active:
                        raise AppException(
                            status_code=403,
                            code="FORBIDDEN",
                            message="Apenas um Dono (OWNER) pode aprovar liberação acima do limite de crédito.",
                        )
        elif is_owner:
            approved_by = actor_user_id

        customer_name = (
            None
            if client is not None
            else ((payload.customer_name or "").strip() or "Cliente Avulso")
        )
        customer_phone = (
            None
            if client is not None
            else ((payload.customer_phone or "").strip() or None)
        )

        receivable = Receivable(
            unit_id=unit_id,
            client_id=payload.client_id,
            customer_name=customer_name,
            customer_phone=customer_phone,
            work_order_id=payload.work_order_id,
            status=ReceivableStatus.PENDING.value,
            original_amount=amount,
            current_balance=amount,
            due_date=payload.due_date,
            description=payload.description,
            approved_by=approved_by,
            created_by=actor_user_id,
        )
        db.add(receivable)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="CREATE_RECEIVABLE",
            entity_type="receivables",
            entity_id=str(receivable.id),
            details={
                "client_id": str(payload.client_id) if payload.client_id else None,
                "customer_name": customer_name,
                "amount": str(amount),
                "due_date": str(payload.due_date),
                "approved_by": str(approved_by) if approved_by else None,
            },
        )
        db.commit()
        db.refresh(receivable)
        return self.serialize_receivable(receivable)

    def create_payment(
        self,
        db: Session,
        unit_id: uuid.UUID,
        receivable_id: uuid.UUID,
        payload: CreateReceivablePaymentRequest,
        actor_user_id: uuid.UUID,
    ) -> ReceivablePaymentResponse:
        receivable = db.execute(
            sa.select(Receivable)
            .where(
                Receivable.unit_id == unit_id,
                Receivable.id == receivable_id,
            )
            .with_for_update()
        ).scalar_one_or_none()

        if not receivable:
            raise AppException(
                status_code=404,
                code="RECEIVABLE_NOT_FOUND",
                message="Título de fiado não encontrado.",
            )

        if receivable.status == ReceivableStatus.PAID.value or receivable.current_balance <= Decimal("0.00"):
            raise AppException(
                status_code=400,
                code="RECEIVABLE_ALREADY_PAID",
                message="O título já está totalmente quitado.",
            )

        amount = Decimal(payload.amount)
        if amount > receivable.current_balance:
            raise AppException(
                status_code=400,
                code="AMOUNT_EXCEEDS_BALANCE",
                message=f"O valor informado (R$ {amount:.2f}) excede o saldo devedor atual (R$ {receivable.current_balance:.2f}).",
            )

        # Registra entrada automática no caixa aberto da unidade
        client_name = (
            receivable.client.full_name
            if receivable.client
            else (receivable.customer_name or "Cliente Avulso")
        )
        cash_movement_id = cash_register_service.record_inflow(
            db=db,
            unit_id=unit_id,
            amount=amount,
            payment_method=payload.payment_method,
            category="RECEIVABLE_PAYMENT",
            description=f"Recebimento de fiado - {client_name}",
            user_id=actor_user_id,
            reference_type="RECEIVABLE",
            reference_id=receivable.id,
        )

        receivable.current_balance -= amount
        if receivable.current_balance == Decimal("0.00"):
            receivable.status = ReceivableStatus.PAID.value
        else:
            receivable.status = ReceivableStatus.PARTIALLY_PAID.value

        payment = ReceivablePayment(
            receivable_id=receivable.id,
            amount=amount,
            payment_method=payload.payment_method,
            cash_movement_id=cash_movement_id,
            notes=payload.notes,
            created_by=actor_user_id,
        )
        db.add(payment)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="CREATE_RECEIVABLE_PAYMENT",
            entity_type="receivable_payments",
            entity_id=str(payment.id),
            details={
                "receivable_id": str(receivable.id),
                "amount": str(amount),
                "remaining_balance": str(receivable.current_balance),
                "payment_method": payload.payment_method,
            },
        )

        event_bus.publish(
            db,
            "receivable.payment_received",
            {
                "unit_id": str(unit_id),
                "receivable_id": str(receivable.id),
                "payment_id": str(payment.id),
                "amount": str(amount),
                "payment_method": payload.payment_method,
                "actor_user_id": str(actor_user_id),
            },
        )

        db.commit()
        db.refresh(payment)
        return self.serialize_payment(payment)

    # -------------------------------------------------------------------------
    # Implementação de ReceivableServiceContract
    # -------------------------------------------------------------------------
    def get_client_debt(
        self,
        db: Session,
        client_id: uuid.UUID,
        unit_id: uuid.UUID | None = None,
    ) -> Decimal:
        query = sa.select(
            sa.func.coalesce(sa.func.sum(Receivable.current_balance), Decimal("0.00"))
        ).where(
            Receivable.client_id == client_id,
            Receivable.status.in_([ReceivableStatus.PENDING.value, ReceivableStatus.PARTIALLY_PAID.value]),
        )
        if unit_id:
            query = query.where(Receivable.unit_id == unit_id)
        return Decimal(db.execute(query).scalar_one())

    def create_receivable_contract(
        self,
        db: Session,
        unit_id: uuid.UUID,
        client_id: uuid.UUID,
        amount: Decimal,
        due_date: date,
        description: str,
        user_id: uuid.UUID,
        work_order_id: uuid.UUID | None = None,
        approved_by: uuid.UUID | None = None,
    ) -> uuid.UUID:
        receivable = Receivable(
            unit_id=unit_id,
            client_id=client_id,
            work_order_id=work_order_id,
            status=ReceivableStatus.PENDING.value,
            original_amount=amount,
            current_balance=amount,
            due_date=due_date,
            description=description,
            approved_by=approved_by,
            created_by=user_id,
        )
        db.add(receivable)
        db.flush()
        return receivable.id


receivable_service = ReceivableService()
