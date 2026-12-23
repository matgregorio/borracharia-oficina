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


class WorkOrderStatus(str, Enum):
    DRAFT = "DRAFT"
    OPEN = "OPEN"
    IN_PROGRESS = "IN_PROGRESS"
    WAITING_PARTS = "WAITING_PARTS"
    COMPLETED = "COMPLETED"
    CANCELED = "CANCELED"


class WorkOrderItemType(str, Enum):
    SERVICE = "SERVICE"
    PRODUCT = "PRODUCT"


class FuelLevel(str, Enum):
    EMPTY = "EMPTY"
    ONE_QUARTER = "ONE_QUARTER"
    HALF = "HALF"
    THREE_QUARTERS = "THREE_QUARTERS"
    FULL = "FULL"


class WorkOrder(Base):
    __tablename__ = "work_orders"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id"),
        nullable=False,
        index=True,
    )
    number: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    client_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("clients.id"),
        nullable=False,
        index=True,
    )
    vehicle_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("vehicles.id"),
        nullable=False,
        index=True,
    )
    status: Mapped[str] = mapped_column(
        sa.String(30), nullable=False, default=WorkOrderStatus.OPEN.value, index=True
    )
    description: Mapped[str] = mapped_column(sa.Text, nullable=False)
    internal_notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    subtotal_services: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2),
        nullable=False,
        default=Decimal("0.00"),
    )
    subtotal_products: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2),
        nullable=False,
        default=Decimal("0.00"),
    )
    discount: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2),
        nullable=False,
        default=Decimal("0.00"),
    )
    total_amount: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2),
        nullable=False,
        default=Decimal("0.00"),
    )
    opened_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    warranty_days: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    warranty_expires_at: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    next_revision_days: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    next_revision_date: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    next_revision_note: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id"),
        nullable=False,
    )
    assigned_to: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    client = relationship("Client", foreign_keys=[client_id], lazy="selectin")
    vehicle = relationship("Vehicle", foreign_keys=[vehicle_id], lazy="selectin")
    items = relationship(
        "WorkOrderItem",
        back_populates="work_order",
        cascade="all, delete-orphan",
        order_by="WorkOrderItem.created_at",
        lazy="selectin",
    )
    checklist = relationship(
        "WorkOrderChecklist",
        back_populates="work_order",
        uselist=False,
        cascade="all, delete-orphan",
        lazy="selectin",
    )

    __table_args__ = (
        sa.UniqueConstraint("unit_id", "number", name="uq_work_orders_unit_number"),
        sa.CheckConstraint("total_amount >= 0", name="chk_work_orders_total_amount_positive"),
        sa.CheckConstraint("discount >= 0", name="chk_work_orders_discount_positive"),
    )


class WorkOrderItem(Base):
    __tablename__ = "work_order_items"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    work_order_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    item_type: Mapped[str] = mapped_column(sa.String(20), nullable=False)
    product_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("products.id"),
        nullable=True,
        index=True,
    )
    service_code: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    name: Mapped[str] = mapped_column(sa.String(150), nullable=False)
    quantity: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False
    )
    cost_price: Mapped[Decimal | None] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=True
    )
    total_price: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    work_order = relationship("WorkOrder", back_populates="items")

    __table_args__ = (
        sa.CheckConstraint("quantity > 0", name="chk_wo_items_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0", name="chk_wo_items_unit_price_positive"),
        sa.CheckConstraint("total_price >= 0", name="chk_wo_items_total_price_positive"),
    )


class WorkOrderChecklist(Base):
    __tablename__ = "work_order_checklists"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    work_order_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
    )
    fuel_level: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    odometer: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    notes: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    damage_photos: Mapped[list[str] | None] = mapped_column(
        sa.JSON, nullable=True, default=list
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    work_order = relationship("WorkOrder", back_populates="checklist")

    __table_args__ = (
        sa.CheckConstraint("odometer >= 0", name="chk_wo_checklist_odometer_positive"),
    )
