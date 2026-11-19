from datetime import datetime, timezone
from enum import Enum
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class WhatsAppMessageType(str, Enum):
    QUOTE_SEND = "QUOTE_SEND"
    WORK_ORDER_STATUS = "WORK_ORDER_STATUS"
    WORK_ORDER_READY = "WORK_ORDER_READY"


class WhatsAppMessage(Base):
    __tablename__ = "whatsapp_messages"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id"),
        nullable=False,
        index=True,
    )
    client_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("clients.id"),
        nullable=False,
        index=True,
    )
    phone: Mapped[str] = mapped_column(sa.String(30), nullable=False)
    message_type: Mapped[str] = mapped_column(sa.String(40), nullable=False)
    reference_type: Mapped[str] = mapped_column(sa.String(40), nullable=False)
    reference_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        nullable=False,
        index=True,
    )
    content: Mapped[str] = mapped_column(sa.Text, nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )

    client = relationship("Client", foreign_keys=[client_id], lazy="selectin")
    unit = relationship("Unit", foreign_keys=[unit_id], lazy="selectin")
