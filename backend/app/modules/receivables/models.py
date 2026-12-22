from datetime import date, datetime, timezone
from decimal import Decimal
from enum import Enum
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class ReceivableStatus(str, Enum):
    PENDING = "PENDING"
    PARTIALLY_PAID = "PARTIALLY_PAID"
    PAID = "PAID"
    CANCELLED = "CANCELLED"


class Receivable(Base):
    __tablename__ = "receivables"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    client_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("clients.id", ondelete="RESTRICT"),
        nullable=True,
        index=True,
    )
    customer_name: Mapped[str | None] = mapped_column(sa.String(150), nullable=True)
    customer_phone: Mapped[str | None] = mapped_column(sa.String(30), nullable=True)
    work_order_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    status: Mapped[str] = mapped_column(
        sa.String(20),
        nullable=False,
        default=ReceivableStatus.PENDING.value,
        index=True,
    )
    original_amount: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False
    )
    current_balance: Mapped[Decimal] = mapped_column(
        sa.Numeric(12, 2), nullable=False
    )
    due_date: Mapped[date] = mapped_column(sa.Date, nullable=False, index=True)
    description: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    approved_by: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    # Relationships
    client = relationship("Client", lazy="selectin")
    work_order = relationship("WorkOrder", lazy="selectin")
    creator = relationship("User", foreign_keys=[created_by], lazy="selectin")
    approver = relationship("User", foreign_keys=[approved_by], lazy="selectin")
    payments: Mapped[list["ReceivablePayment"]] = relationship(
        "ReceivablePayment",
        back_populates="receivable",
        cascade="all, delete-orphan",
        order_by="ReceivablePayment.created_at.asc()",
        lazy="selectin",
    )

    __table_args__ = (
        sa.CheckConstraint("original_amount > 0", name="chk_receivable_original_amount"),
        sa.CheckConstraint("current_balance >= 0", name="chk_receivable_current_balance"),
    )


class ReceivablePayment(Base):
    __tablename__ = "receivable_payments"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    receivable_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("receivables.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    amount: Mapped[Decimal] = mapped_column(sa.Numeric(12, 2), nullable=False)
    payment_method: Mapped[str] = mapped_column(
        sa.String(30), nullable=False, index=True
    )
    payment_date: Mapped[date] = mapped_column(
        sa.Date, nullable=False, default=date.today
    )
    cash_movement_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("cash_movements.id", ondelete="SET NULL"),
        nullable=True,
    )
    notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    # Relationships
    receivable: Mapped["Receivable"] = relationship(
        "Receivable", back_populates="payments", lazy="selectin"
    )
    cash_movement = relationship("CashMovement", lazy="selectin")
    creator = relationship("User", foreign_keys=[created_by], lazy="selectin")

    __table_args__ = (
        sa.CheckConstraint("amount > 0", name="chk_receivable_payment_amount"),
    )
