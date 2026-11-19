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


class QuoteStatus(str, Enum):
    DRAFT = "DRAFT"
    OPEN = "OPEN"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"
    CONVERTED = "CONVERTED"


class Quote(Base):
    __tablename__ = "quotes"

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
        sa.String(30), nullable=False, default=QuoteStatus.OPEN.value, index=True
    )
    description: Mapped[str] = mapped_column(sa.Text, nullable=False)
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
    valid_until: Mapped[date | None] = mapped_column(sa.Date, nullable=True)
    converted_work_order_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id"),
        nullable=True,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id"),
        nullable=False,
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
        "QuoteItem",
        back_populates="quote",
        cascade="all, delete-orphan",
        order_by="QuoteItem.created_at",
        lazy="selectin",
    )
    converted_work_order = relationship(
        "WorkOrder",
        foreign_keys=[converted_work_order_id],
        lazy="selectin",
    )

    __table_args__ = (
        sa.UniqueConstraint("unit_id", "number", name="uq_quotes_unit_number"),
        sa.CheckConstraint("total_amount >= 0", name="chk_quotes_total_amount_positive"),
        sa.CheckConstraint("discount >= 0", name="chk_quotes_discount_positive"),
    )


class QuoteItem(Base):
    __tablename__ = "quote_items"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    quote_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("quotes.id", ondelete="CASCADE"),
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
    name: Mapped[str] = mapped_column(sa.String(150), nullable=False)
    quantity: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    unit_price: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False
    )
    total_price: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    quote = relationship("Quote", back_populates="items")

    __table_args__ = (
        sa.CheckConstraint("quantity > 0", name="chk_quote_items_quantity_positive"),
        sa.CheckConstraint("unit_price >= 0", name="chk_quote_items_unit_price_positive"),
        sa.CheckConstraint("total_price >= 0", name="chk_quote_items_total_price_positive"),
    )
