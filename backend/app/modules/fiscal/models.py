from datetime import datetime, timezone
from decimal import Decimal
import uuid

import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base
from app.modules.fiscal.enums import (
    FiscalDocumentStatus,
    FiscalEnvironment,
)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class FiscalUnitConfig(Base):
    """Configuração fiscal por unidade emitente (1:1 com units.id)."""

    __tablename__ = "fiscal_unit_configs"
    __table_args__ = (
        sa.CheckConstraint("nfse_next_number >= 1", name="ck_fiscal_cfg_nfse_next_num"),
        sa.CheckConstraint("nfce_next_number >= 1", name="ck_fiscal_cfg_nfce_next_num"),
        sa.CheckConstraint("nfe_next_number >= 1", name="ck_fiscal_cfg_nfe_next_num"),
        sa.CheckConstraint(
            "default_iss_rate IS NULL OR (default_iss_rate >= 0 AND default_iss_rate <= 100)",
            name="ck_fiscal_cfg_iss_rate_range",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )

    # Identificação do emitente
    cnpj: Mapped[str | None] = mapped_column(sa.String(14), nullable=True)
    legal_name: Mapped[str | None] = mapped_column(sa.String(200), nullable=True)
    trade_name: Mapped[str | None] = mapped_column(sa.String(200), nullable=True)
    state_registration: Mapped[str | None] = mapped_column(sa.String(30), nullable=True)
    municipal_registration: Mapped[str | None] = mapped_column(sa.String(30), nullable=True)
    cnae_main: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    tax_regime: Mapped[str | None] = mapped_column(sa.String(30), nullable=True)

    # Endereço fiscal
    cep: Mapped[str | None] = mapped_column(sa.String(10), nullable=True)
    street: Mapped[str | None] = mapped_column(sa.String(200), nullable=True)
    address_number: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    complement: Mapped[str | None] = mapped_column(sa.String(100), nullable=True)
    neighborhood: Mapped[str | None] = mapped_column(sa.String(100), nullable=True)
    city: Mapped[str | None] = mapped_column(sa.String(100), nullable=True)
    city_ibge_code: Mapped[str | None] = mapped_column(sa.String(10), nullable=True)
    state: Mapped[str | None] = mapped_column(sa.String(2), nullable=True)
    phone: Mapped[str | None] = mapped_column(sa.String(30), nullable=True)
    email: Mapped[str | None] = mapped_column(sa.String(150), nullable=True)

    # Ambiente e provedor
    environment: Mapped[str] = mapped_column(
        sa.String(20),
        nullable=False,
        default=FiscalEnvironment.HOMOLOGATION.value,
        server_default=sa.text("'HOMOLOGATION'"),
    )
    production_confirmed_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    production_confirmed_by: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    provider_name: Mapped[str] = mapped_column(
        sa.String(40),
        nullable=False,
        default="fake",
        server_default=sa.text("'fake'"),
    )
    provider_account_id: Mapped[str | None] = mapped_column(sa.String(120), nullable=True)
    provider_credentials_encrypted: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    # CSC NFC-e (token criptografado em repouso)
    csc_id: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    csc_token_encrypted: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    # Certificado Digital A1 (criptografado em repouso)
    certificate_pfx_encrypted: Mapped[bytes | None] = mapped_column(sa.LargeBinary, nullable=True)
    certificate_password_encrypted: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    certificate_filename: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    certificate_subject: Mapped[str | None] = mapped_column(sa.String(255), nullable=True)
    certificate_expires_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    certificate_uploaded_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )

    # Tipos habilitados, séries, numeração e padrões configuráveis
    nfse_enabled: Mapped[bool] = mapped_column(
        sa.Boolean, nullable=False, default=False, server_default=sa.text("false")
    )
    nfse_series: Mapped[str] = mapped_column(
        sa.String(10), nullable=False, default="1", server_default=sa.text("'1'")
    )
    nfse_next_number: Mapped[int] = mapped_column(
        sa.Integer, nullable=False, default=1, server_default=sa.text("1")
    )

    nfce_enabled: Mapped[bool] = mapped_column(
        sa.Boolean, nullable=False, default=False, server_default=sa.text("false")
    )
    nfce_series: Mapped[str] = mapped_column(
        sa.String(10), nullable=False, default="1", server_default=sa.text("'1'")
    )
    nfce_next_number: Mapped[int] = mapped_column(
        sa.Integer, nullable=False, default=1, server_default=sa.text("1")
    )

    nfe_enabled: Mapped[bool] = mapped_column(
        sa.Boolean, nullable=False, default=False, server_default=sa.text("false")
    )
    nfe_series: Mapped[str] = mapped_column(
        sa.String(10), nullable=False, default="1", server_default=sa.text("'1'")
    )
    nfe_next_number: Mapped[int] = mapped_column(
        sa.Integer, nullable=False, default=1, server_default=sa.text("1")
    )

    default_service_code: Mapped[str | None] = mapped_column(sa.String(20), nullable=True)
    default_iss_rate: Mapped[Decimal | None] = mapped_column(
        sa.Numeric(precision=5, scale=2), nullable=True
    )
    default_ncm: Mapped[str | None] = mapped_column(sa.String(10), nullable=True)
    default_cfop_product: Mapped[str | None] = mapped_column(sa.String(10), nullable=True)
    default_csosn: Mapped[str | None] = mapped_column(sa.String(10), nullable=True)

    # Auditoria
    updated_by: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )


class FiscalDocument(Base):
    """Documento fiscal emitido manualmente a partir de uma Ordem de Serviço."""

    __tablename__ = "fiscal_documents"
    __table_args__ = (
        sa.CheckConstraint("total_amount >= 0", name="ck_fiscal_docs_total_amount_nonneg"),
        sa.CheckConstraint("total_services >= 0", name="ck_fiscal_docs_total_services_nonneg"),
        sa.CheckConstraint("total_products >= 0", name="ck_fiscal_docs_total_products_nonneg"),
        sa.CheckConstraint("discount_amount >= 0", name="ck_fiscal_docs_discount_nonneg"),
        sa.Index(
            "uq_fiscal_documents_active_wo_type",
            "unit_id",
            "work_order_id",
            "doc_type",
            unique=True,
            postgresql_where=sa.text("status <> 'CANCELED'"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    work_order_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("work_orders.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    work_order_number: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    vehicle_plate: Mapped[str | None] = mapped_column(sa.String(15), nullable=True)
    client_name: Mapped[str | None] = mapped_column(sa.String(150), nullable=True)
    doc_type: Mapped[str] = mapped_column(sa.String(10), nullable=False, index=True)
    environment: Mapped[str] = mapped_column(sa.String(20), nullable=False)
    status: Mapped[str] = mapped_column(
        sa.String(20),
        nullable=False,
        default=FiscalDocumentStatus.PENDING.value,
        index=True,
    )
    idempotency_key: Mapped[str] = mapped_column(
        sa.String(120), nullable=False, unique=True
    )
    series: Mapped[str] = mapped_column(sa.String(10), nullable=False)
    number: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)

    provider_name: Mapped[str] = mapped_column(sa.String(40), nullable=False)
    external_id: Mapped[str | None] = mapped_column(sa.String(120), nullable=True, index=True)
    access_key: Mapped[str | None] = mapped_column(sa.String(60), nullable=True, index=True)
    protocol_number: Mapped[str | None] = mapped_column(sa.String(60), nullable=True)

    total_services: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False, default=Decimal("0.00")
    )
    total_products: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False, default=Decimal("0.00")
    )
    discount_amount: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False, default=Decimal("0.00")
    )
    total_amount: Mapped[Decimal] = mapped_column(
        sa.Numeric(precision=12, scale=2), nullable=False, default=Decimal("0.00")
    )

    items_snapshot_json: Mapped[list[dict]] = mapped_column(
        postgresql.JSONB, nullable=False, default=list
    )
    recipient_snapshot_json: Mapped[dict] = mapped_column(
        postgresql.JSONB, nullable=False, default=dict
    )

    xml_storage_path: Mapped[str | None] = mapped_column(sa.String(500), nullable=True)
    pdf_storage_path: Mapped[str | None] = mapped_column(sa.String(500), nullable=True)

    last_error_code: Mapped[str | None] = mapped_column(sa.String(60), nullable=True)
    last_error_message: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    cancellation_reason: Mapped[str | None] = mapped_column(sa.Text, nullable=True)

    issued_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)
    authorized_at: Mapped[datetime | None] = mapped_column(
        sa.DateTime(timezone=True), nullable=True
    )
    canceled_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True), nullable=True)

    created_by: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    canceled_by: Mapped[uuid.UUID | None] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    attempts = relationship(
        "FiscalAttempt",
        back_populates="fiscal_document",
        cascade="all, delete-orphan",
        order_by="FiscalAttempt.attempt_number.asc()",
        lazy="selectin",
    )


class FiscalAttempt(Base):
    """Histórico imutável de tentativas de emissão, consulta e cancelamento fiscal."""

    __tablename__ = "fiscal_attempts"

    id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    fiscal_document_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("fiscal_documents.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    unit_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("units.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    attempt_number: Mapped[int] = mapped_column(sa.Integer, nullable=False)
    operation: Mapped[str] = mapped_column(sa.String(20), nullable=False)
    provider_name: Mapped[str] = mapped_column(sa.String(40), nullable=False)
    status: Mapped[str] = mapped_column(sa.String(20), nullable=False)
    http_status: Mapped[int | None] = mapped_column(sa.Integer, nullable=True)
    provider_code: Mapped[str | None] = mapped_column(sa.String(60), nullable=True)
    provider_message: Mapped[str | None] = mapped_column(sa.Text, nullable=True)
    response_summary_json: Mapped[dict] = mapped_column(
        postgresql.JSONB, nullable=False, default=dict
    )
    actor_user_id: Mapped[uuid.UUID] = mapped_column(
        postgresql.UUID(as_uuid=True),
        sa.ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        sa.DateTime(timezone=True), nullable=False, default=utcnow, index=True
    )

    fiscal_document = relationship("FiscalDocument", back_populates="attempts")
