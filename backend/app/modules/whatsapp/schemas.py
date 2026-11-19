from datetime import datetime
from typing import Literal
import uuid
from pydantic import BaseModel

from app.modules.whatsapp.models import WhatsAppMessageType


class WhatsAppGenerateRequest(BaseModel):
    message_type: WhatsAppMessageType
    reference_type: Literal["QUOTE", "WORK_ORDER"]
    reference_id: uuid.UUID


class WhatsAppMessageResponse(BaseModel):
    id: uuid.UUID
    unit_id: uuid.UUID
    client_id: uuid.UUID
    phone: str
    message_type: WhatsAppMessageType
    reference_type: str
    reference_id: uuid.UUID
    content: str
    whatsapp_url: str
    created_at: datetime

    model_config = {"from_attributes": True}


class PaginatedWhatsAppMessagesResponse(BaseModel):
    items: list[WhatsAppMessageResponse]
    total: int
    page: int
    page_size: int
