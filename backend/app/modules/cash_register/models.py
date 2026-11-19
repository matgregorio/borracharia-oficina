from datetime import datetime, timezone
from decimal import Decimal
from enum import Enum
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class CashRegisterStatus(str, Enum):
    OPEN = "OPEN"
    CLOSED = "CLOSED"


class CashMovementType(str, Enum):
    INFLOW = "INFLOW"
    OUTFLOW = "OUTFLOW"


class CashRegister(Base):
    __tablename__ = "cash_registers"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    status: Mapped[str] = mapped_column(
        sa.String(20), nullable=False, default=CashRegisterStatus.OPEN.value, index=True
    )
    opened_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    closed_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    opened_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    closed_by: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    opening_balance: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )
    closing_balance: Mapped[Decimal | None] = mapped_column(
        sa.Numeric(12, 2), nullable=True
    )
    total_inflows: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )
    total_outflows: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )
    expected_balance: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False, default=Decimal("0.00")
    )
    difference: Mapped[Decimal | None] = mapped_column(
        sa.Numeric(12, 2), nullable=True
    )
    notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    # Relationships
    movements: Mapped[list["CashMovement"]] = relationship(
        "CashMovement",
        back_populates="cash_register",
        cascade="all, delete-orphan",
        order_by="CashMovement.created_at.asc()",
        lazy="selectin",
    )
    opened_by_user = relationship(
        "User", foreign_keys=[opened_by], lazy="selectin"
    )
    closed_by_user = relationship(
        "User", foreign_keys=[closed_by], lazy="selectin"
    )

    __table_args__ = (
        sa.Index(
            "uq_cash_register_open_per_unit",
            "unit_id",
            unique=True,
            postgresql_where=(sa.column("status") == "OPEN"),
        ),
        sa.CheckConstraint(
            "opening_balance >= 0", name="chk_cash_register_opening_balance"
        ),
    )


class CashMovement(Base):
    __tablename__ = "cash_movements"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    cash_register_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("cash_registers.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    movement_type: Mapped[str] = mapped_column(
        sa.String(20), nullable=False, index=True
    )
    category: Mapped[str] = mapped_column(
        sa.String(40), nullable=False, index=True
    )
    payment_method: Mapped[str] = mapped_column(
        sa.String(30), nullable=False, index=True
    )
    amount: Mapped[Decimal] = mapped_column(sa.Numeric(12, 2), nullable=False)
    description: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    reference_type: Mapped[str | None] = mapped_column(
        sa.String(30), nullable=True
    )
    reference_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True), nullable=True, index=True
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    # Relationships
    cash_register: Mapped["CashRegister"] = relationship(
        "CashRegister", back_populates="movements", lazy="selectin"
    )
    user = relationship("User", foreign_keys=[created_by], lazy="selectin")

    __table_args__ = (
        sa.CheckConstraint("amount > 0", name="chk_cash_movement_amount"),
    )
