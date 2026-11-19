import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.core.audit.models import AuditLog


def log_audit(
    db: Session,
    *,
    user_id: uuid.UUID,
    action: str,
    entity_type: str,
    entity_id: str | uuid.UUID | None = None,
    unit_id: uuid.UUID | None = None,
    details: dict[str, Any] | None = None,
    ip_address: str | None = None,
) -> AuditLog:
    """Adiciona um registro de auditoria na sessão atual sem commit próprio."""
    entry = AuditLog(
        unit_id=unit_id,
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details or {},
        ip_address=ip_address,
    )
    db.add(entry)
    return entry
