from datetime import date, datetime, time
from enum import Enum
import uuid
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class ScheduleStatus(str, Enum):
    SCHEDULED = "SCHEDULED"
    CONFIRMED = "CONFIRMED"
    IN_ATTENDANCE = "IN_ATTENDANCE"
    COMPLETED = "COMPLETED"
    CANCELED = "CANCELED"
    NO_SHOW = "NO_SHOW"


class SchedulePickupMode(str, Enum):
    CLIENT_BRINGS = "CLIENT_BRINGS"
    WORKSHOP_PICKUP = "WORKSHOP_PICKUP"


class Schedule(Base):
    __tablename__ = "schedules"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    client_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("clients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    vehicle_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("vehicles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    scheduled_date: Mapped[date] = mapped_column(
        sa.Date, nullable=False, index=True
    )
    scheduled_time: Mapped[time] = mapped_column(
        sa.Time, nullable=False
    )
    estimated_duration_minutes: Mapped[int] = mapped_column(
        sa.Integer, nullable=False, default=30
    )
    service_description: Mapped[str] = mapped_column(
        sa.Text, nullable=False
    )
    notes: Mapped[str | None] = mapped_column(
        sa.Text, nullable=True
    )
    pickup_mode: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default=SchedulePickupMode.CLIENT_BRINGS.value,
        server_default=sa.text("'CLIENT_BRINGS'"),
    )
    pickup_address: Mapped[str | None] = mapped_column(
        sa.String(255), nullable=True
    )
    status: Mapped[str] = mapped_column(
        sa.String(30),
        nullable=False,
        default=ScheduleStatus.SCHEDULED.value,
        index=True,
    )
    work_order_id: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
        onupdate=sa.func.now(),
    )

    # Relacionamentos
    unit = relationship("Unit", lazy="joined")
    client = relationship("Client", lazy="joined")
    vehicle = relationship("Vehicle", lazy="joined")
    work_order = relationship("WorkOrder", lazy="joined")
    creator = relationship("User", foreign_keys=[created_by], lazy="joined")
