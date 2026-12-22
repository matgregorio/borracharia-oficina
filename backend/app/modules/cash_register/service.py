from datetime import datetime, timezone
from decimal import Decimal
import uuid

import sqlalchemy as sa
from sqlalchemy.orm import Session

from app.core.audit.service import log_audit
from app.core.exceptions import AppException
from app.modules.cash_register.models import (
    CashMovement,
    CashMovementType,
    CashRegister,
    CashRegisterStatus,
)
from app.modules.cash_register.schemas import (
    CashMovementResponse,
    CashRegisterCloseResponse,
    CashRegisterResponse,
    CloseCashRegisterRequest,
    CreateCashMovementRequest,
    OpenCashRegisterRequest,
)


def format_decimal(value: Decimal | None) -> str:
    if value is None:
        return "0.00"
    return f"{value:.2f}"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CashRegisterService:
    """Serviço de gerenciamento do Caixa Diário."""

    def serialize_movement(self, mov: CashMovement) -> CashMovementResponse:
        return CashMovementResponse(
            id=mov.id,
            cash_register_id=mov.cash_register_id,
            type=CashMovementType(mov.movement_type),
            amount=format_decimal(mov.amount),
            payment_method=mov.payment_method,
            category=mov.category,
            description=mov.description,
            reference_type=mov.reference_type,
            reference_id=mov.reference_id,
            user_id=mov.created_by,
            created_at=mov.created_at,
        )

    def serialize_register(self, reg: CashRegister) -> CashRegisterResponse:
        movements_dto = [self.serialize_movement(m) for m in reg.movements]
        return CashRegisterResponse(
            id=reg.id,
            unit_id=reg.unit_id,
            user_id=reg.opened_by,
            opened_at=reg.opened_at,
            closed_at=reg.closed_at,
            initial_balance=format_decimal(reg.opening_balance),
            current_balance=format_decimal(reg.expected_balance),
            total_inflows=format_decimal(reg.total_inflows),
            total_outflows=format_decimal(reg.total_outflows),
            status=CashRegisterStatus(reg.status),
            notes=reg.notes,
            movements=movements_dto,
        )

    def open_cash_register(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: OpenCashRegisterRequest,
        actor_user_id: uuid.UUID,
    ) -> CashRegisterResponse:
        # Verifica se já existe caixa aberto para a unidade
        existing = db.execute(
            sa.select(CashRegister)
            .where(
                CashRegister.unit_id == unit_id,
                CashRegister.status == CashRegisterStatus.OPEN.value,
            )
            .with_for_update()
        ).scalar_one_or_none()

        if existing:
            raise AppException(
                status_code=409,
                code="CASH_REGISTER_ALREADY_OPEN",
                message="Já existe um caixa aberto para esta unidade.",
            )

        initial = Decimal(payload.initial_balance)
        reg = CashRegister(
            unit_id=unit_id,
            status=CashRegisterStatus.OPEN.value,
            opened_by=actor_user_id,
            opening_balance=initial,
            expected_balance=initial,
            total_inflows=Decimal("0.00"),
            total_outflows=Decimal("0.00"),
            notes=payload.notes,
        )
        db.add(reg)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="OPEN_CASH_REGISTER",
            entity_type="cash_registers",
            entity_id=str(reg.id),
            details={
                "unit_id": str(unit_id),
                "initial_balance": str(initial),
            },
        )
        db.commit()
        db.refresh(reg)
        return self.serialize_register(reg)

    def get_or_create_open_register(
        self,
        db: Session,
        unit_id: uuid.UUID,
        actor_user_id: uuid.UUID,
        *,
        for_update: bool = False,
        commit_if_created: bool = False,
    ) -> CashRegister:
        stmt = sa.select(CashRegister).where(
            CashRegister.unit_id == unit_id,
            CashRegister.status == CashRegisterStatus.OPEN.value,
        )
        if for_update:
            stmt = stmt.with_for_update()
        reg = db.execute(stmt).scalar_one_or_none()
        if reg is not None:
            return reg

        reg = CashRegister(
            unit_id=unit_id,
            status=CashRegisterStatus.OPEN.value,
            opened_by=actor_user_id,
            opening_balance=Decimal("0.00"),
            expected_balance=Decimal("0.00"),
            total_inflows=Decimal("0.00"),
            total_outflows=Decimal("0.00"),
            notes="Caixa contínuo (sempre aberto)",
        )
        db.add(reg)
        db.flush()
        if commit_if_created:
            db.commit()
            db.refresh(reg)
        return reg

    def get_current(
        self,
        db: Session,
        unit_id: uuid.UUID,
        actor_user_id: uuid.UUID | None = None,
    ) -> CashRegisterResponse:
        reg = db.execute(
            sa.select(CashRegister).where(
                CashRegister.unit_id == unit_id,
                CashRegister.status == CashRegisterStatus.OPEN.value,
            )
        ).scalar_one_or_none()

        if not reg and actor_user_id is not None:
            reg = self.get_or_create_open_register(
                db,
                unit_id=unit_id,
                actor_user_id=actor_user_id,
                commit_if_created=True,
            )

        if not reg:
            raise AppException(
                status_code=404,
                code="CASH_REGISTER_NOT_FOUND",
                message="Nenhum caixa aberto encontrado para a unidade.",
            )
        return self.serialize_register(reg)

    def create_movement(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: CreateCashMovementRequest,
        actor_user_id: uuid.UUID,
    ) -> CashMovementResponse:
        reg = self.get_or_create_open_register(
            db,
            unit_id=unit_id,
            actor_user_id=actor_user_id,
            for_update=True,
        )

        amount = Decimal(payload.amount)

        if payload.type == CashMovementType.OUTFLOW:
            if reg.expected_balance < amount:
                raise AppException(
                    status_code=409,
                    code="INSUFFICIENT_FUNDS",
                    message="Saldo insuficiente no caixa para realizar a saída.",
                )
            reg.total_outflows += amount
            reg.expected_balance -= amount
        else:
            reg.total_inflows += amount
            reg.expected_balance += amount

        mov = CashMovement(
            cash_register_id=reg.id,
            unit_id=unit_id,
            movement_type=payload.type.value,
            category=payload.category,
            payment_method=payload.payment_method,
            amount=amount,
            description=payload.description,
            created_by=actor_user_id,
        )
        db.add(mov)
        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="CREATE_CASH_MOVEMENT",
            entity_type="cash_movements",
            entity_id=str(mov.id),
            details={
                "type": payload.type.value,
                "amount": str(amount),
                "category": payload.category,
            },
        )
        db.commit()
        db.refresh(mov)
        return self.serialize_movement(mov)

    def close_cash_register(
        self,
        db: Session,
        unit_id: uuid.UUID,
        payload: CloseCashRegisterRequest,
        actor_user_id: uuid.UUID,
    ) -> CashRegisterCloseResponse:
        reg = db.execute(
            sa.select(CashRegister)
            .where(
                CashRegister.unit_id == unit_id,
                CashRegister.status == CashRegisterStatus.OPEN.value,
            )
            .with_for_update()
        ).scalar_one_or_none()

        if not reg:
            raise AppException(
                status_code=409,
                code="CASH_REGISTER_NOT_OPEN",
                message="Nenhum caixa aberto encontrado para fechamento.",
            )

        counted = Decimal(payload.counted_cash)
        expected = reg.expected_balance
        diff = counted - expected

        if diff == 0:
            close_status = "EXACT"
        elif diff < 0:
            close_status = "SHORTAGE"
        else:
            close_status = "SURPLUS"

        reg.closing_balance = counted
        reg.difference = diff
        reg.closed_at = utcnow()
        reg.closed_by = actor_user_id
        reg.status = CashRegisterStatus.CLOSED.value

        if payload.notes:
            reg.notes = f"{reg.notes or ''}\nFechamento: {payload.notes}".strip()

        db.flush()

        log_audit(
            db,
            user_id=actor_user_id,
            action="CLOSE_CASH_REGISTER",
            entity_type="cash_registers",
            entity_id=str(reg.id),
            details={
                "counted_cash": str(counted),
                "expected_balance": str(expected),
                "difference": str(diff),
                "status": close_status,
            },
        )
        db.commit()
        db.refresh(reg)

        return CashRegisterCloseResponse(
            cash_register=self.serialize_register(reg),
            expected_balance=format_decimal(expected),
            counted_cash=format_decimal(counted),
            difference=format_decimal(diff),
            status=close_status,
        )

    def list_history(
        self,
        db: Session,
        unit_id: uuid.UUID,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[CashRegisterResponse], int]:
        query = sa.select(CashRegister).where(CashRegister.unit_id == unit_id)

        count_query = sa.select(sa.func.count()).select_from(query.subquery())
        total = db.execute(count_query).scalar_one()

        limit = max(1, min(page_size, 100))
        offset = max(0, (page - 1) * limit)

        query = query.order_by(CashRegister.opened_at.desc()).offset(offset).limit(limit)
        results = db.execute(query).scalars().all()

        items = [self.serialize_register(r) for r in results]
        return items, int(total)

    # -------------------------------------------------------------------------
    # Implementação de CashRegisterServiceContract
    # -------------------------------------------------------------------------
    def record_inflow(
        self,
        db: Session,
        unit_id: uuid.UUID,
        amount: Decimal,
        payment_method: str,
        category: str,
        description: str,
        user_id: uuid.UUID,
        reference_type: str | None = None,
        reference_id: uuid.UUID | None = None,
    ) -> uuid.UUID:
        reg = self.get_or_create_open_register(
            db,
            unit_id=unit_id,
            actor_user_id=user_id,
            for_update=True,
        )

        reg.total_inflows += amount
        reg.expected_balance += amount

        mov = CashMovement(
            cash_register_id=reg.id,
            unit_id=unit_id,
            movement_type=CashMovementType.INFLOW.value,
            category=category,
            payment_method=payment_method,
            amount=amount,
            description=description,
            reference_type=reference_type,
            reference_id=reference_id,
            created_by=user_id,
        )
        db.add(mov)
        db.flush()
        return mov.id

    def record_outflow(
        self,
        db: Session,
        unit_id: uuid.UUID,
        amount: Decimal,
        payment_method: str,
        category: str,
        description: str,
        user_id: uuid.UUID,
        reference_type: str | None = None,
        reference_id: uuid.UUID | None = None,
    ) -> uuid.UUID:
        reg = self.get_or_create_open_register(
            db,
            unit_id=unit_id,
            actor_user_id=user_id,
            for_update=True,
        )

        if reg.expected_balance < amount:
            raise AppException(
                status_code=409,
                code="INSUFFICIENT_FUNDS",
                message="Saldo insuficiente no caixa para realizar a saída.",
            )

        reg.total_outflows += amount
        reg.expected_balance -= amount

        mov = CashMovement(
            cash_register_id=reg.id,
            unit_id=unit_id,
            movement_type=CashMovementType.OUTFLOW.value,
            category=category,
            payment_method=payment_method,
            amount=amount,
            description=description,
            reference_type=reference_type,
            reference_id=reference_id,
            created_by=user_id,
        )
        db.add(mov)
        db.flush()
        return mov.id

    def has_open_register(self, db: Session, unit_id: uuid.UUID) -> bool:
        stmt = sa.select(
            sa.select(CashRegister.id)
            .where(
                CashRegister.unit_id == unit_id,
                CashRegister.status == CashRegisterStatus.OPEN.value,
            )
            .exists()
        )
        return bool(db.execute(stmt).scalar())


cash_register_service = CashRegisterService()


def on_work_order_completed(db: Session, payload: dict) -> None:
    """Consome evento work_order.completed e registra entrada no caixa se aberto."""
    unit_id_raw = payload.get("unit_id")
    work_order_id_raw = payload.get("work_order_id")
    actor_id_raw = payload.get("actor_user_id")
    total_amount_raw = payload.get("total_amount")
    payment_method = payload.get("payment_method", "CASH")

    if not unit_id_raw or not work_order_id_raw or not actor_id_raw or not total_amount_raw:
        return

    unit_id = uuid.UUID(str(unit_id_raw))
    work_order_id = uuid.UUID(str(work_order_id_raw))
    actor_user_id = uuid.UUID(str(actor_id_raw))
    amount = Decimal(str(total_amount_raw))

    if amount <= Decimal("0.00"):
        return

    if str(payment_method).upper() == "FIADO":
        return

    cash_register_service.record_inflow(
        db=db,
        unit_id=unit_id,
        amount=amount,
        payment_method=payment_method,
        category="SERVICE_PAYMENT",
        description="Recebimento da Ordem de Serviço",
        user_id=actor_user_id,
        reference_type="WORK_ORDER",
        reference_id=work_order_id,
    )

