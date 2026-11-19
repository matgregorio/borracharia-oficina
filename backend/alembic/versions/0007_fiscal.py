"""Fiscal module tables and work_order_items.service_code

Revision ID: 0007_fiscal
Revises: 0006_schedules
Create Date: 2026-11-18 22:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0007_fiscal"
down_revision: Union[str, None] = "0006_schedules"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Suporte opcional a código municipal de serviço (NFS-e) em itens de OS
    op.add_column(
        "work_order_items",
        sa.Column("service_code", sa.String(length=20), nullable=True),
    )

    # 2. fiscal_unit_configs
    op.create_table(
        "fiscal_unit_configs",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("cnpj", sa.String(length=14), nullable=True),
        sa.Column("legal_name", sa.String(length=200), nullable=True),
        sa.Column("trade_name", sa.String(length=200), nullable=True),
        sa.Column("state_registration", sa.String(length=30), nullable=True),
        sa.Column("municipal_registration", sa.String(length=30), nullable=True),
        sa.Column("cnae_main", sa.String(length=20), nullable=True),
        sa.Column("tax_regime", sa.String(length=30), nullable=True),
        sa.Column("cep", sa.String(length=10), nullable=True),
        sa.Column("street", sa.String(length=200), nullable=True),
        sa.Column("address_number", sa.String(length=20), nullable=True),
        sa.Column("complement", sa.String(length=100), nullable=True),
        sa.Column("neighborhood", sa.String(length=100), nullable=True),
        sa.Column("city", sa.String(length=100), nullable=True),
        sa.Column("city_ibge_code", sa.String(length=10), nullable=True),
        sa.Column("state", sa.String(length=2), nullable=True),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("email", sa.String(length=150), nullable=True),
        sa.Column(
            "environment",
            sa.String(length=20),
            nullable=False,
            server_default=sa.text("'HOMOLOGATION'"),
        ),
        sa.Column("production_confirmed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "production_confirmed_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "provider_name",
            sa.String(length=40),
            nullable=False,
            server_default=sa.text("'fake'"),
        ),
        sa.Column("provider_account_id", sa.String(length=120), nullable=True),
        sa.Column("provider_credentials_encrypted", sa.Text(), nullable=True),
        sa.Column("csc_id", sa.String(length=20), nullable=True),
        sa.Column("csc_token_encrypted", sa.Text(), nullable=True),
        sa.Column("certificate_pfx_encrypted", sa.LargeBinary(), nullable=True),
        sa.Column("certificate_password_encrypted", sa.Text(), nullable=True),
        sa.Column("certificate_filename", sa.String(length=255), nullable=True),
        sa.Column("certificate_subject", sa.String(length=255), nullable=True),
        sa.Column("certificate_expires_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("certificate_uploaded_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "nfse_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "nfse_series",
            sa.String(length=10),
            nullable=False,
            server_default=sa.text("'1'"),
        ),
        sa.Column(
            "nfse_next_number",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column(
            "nfce_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "nfce_series",
            sa.String(length=10),
            nullable=False,
            server_default=sa.text("'1'"),
        ),
        sa.Column(
            "nfce_next_number",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column(
            "nfe_enabled",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("false"),
        ),
        sa.Column(
            "nfe_series",
            sa.String(length=10),
            nullable=False,
            server_default=sa.text("'1'"),
        ),
        sa.Column(
            "nfe_next_number",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("1"),
        ),
        sa.Column("default_service_code", sa.String(length=20), nullable=True),
        sa.Column("default_iss_rate", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("default_ncm", sa.String(length=10), nullable=True),
        sa.Column("default_cfop_product", sa.String(length=10), nullable=True),
        sa.Column("default_csosn", sa.String(length=10), nullable=True),
        sa.Column(
            "updated_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.CheckConstraint("nfse_next_number >= 1", name="ck_fiscal_cfg_nfse_next_num"),
        sa.CheckConstraint("nfce_next_number >= 1", name="ck_fiscal_cfg_nfce_next_num"),
        sa.CheckConstraint("nfe_next_number >= 1", name="ck_fiscal_cfg_nfe_next_num"),
        sa.CheckConstraint(
            "default_iss_rate IS NULL OR (default_iss_rate >= 0 AND default_iss_rate <= 100)",
            name="ck_fiscal_cfg_iss_rate_range",
        ),
    )
    op.create_index(
        "ix_fiscal_unit_configs_unit_id",
        "fiscal_unit_configs",
        ["unit_id"],
        unique=True,
    )

    # 3. fiscal_documents
    op.create_table(
        "fiscal_documents",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "work_order_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("work_orders.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("work_order_number", sa.Integer(), nullable=False),
        sa.Column("vehicle_plate", sa.String(length=15), nullable=True),
        sa.Column("client_name", sa.String(length=150), nullable=True),
        sa.Column("doc_type", sa.String(length=10), nullable=False),
        sa.Column("environment", sa.String(length=20), nullable=False),
        sa.Column(
            "status",
            sa.String(length=20),
            nullable=False,
            server_default=sa.text("'PENDING'"),
        ),
        sa.Column("idempotency_key", sa.String(length=120), nullable=False),
        sa.Column("series", sa.String(length=10), nullable=False),
        sa.Column("number", sa.Integer(), nullable=True),
        sa.Column("provider_name", sa.String(length=40), nullable=False),
        sa.Column("external_id", sa.String(length=120), nullable=True),
        sa.Column("access_key", sa.String(length=60), nullable=True),
        sa.Column("protocol_number", sa.String(length=60), nullable=True),
        sa.Column(
            "total_services",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default=sa.text("0.00"),
        ),
        sa.Column(
            "total_products",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default=sa.text("0.00"),
        ),
        sa.Column(
            "discount_amount",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default=sa.text("0.00"),
        ),
        sa.Column(
            "total_amount",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default=sa.text("0.00"),
        ),
        sa.Column(
            "items_snapshot_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'[]'::jsonb"),
        ),
        sa.Column(
            "recipient_snapshot_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("xml_storage_path", sa.String(length=500), nullable=True),
        sa.Column("pdf_storage_path", sa.String(length=500), nullable=True),
        sa.Column("last_error_code", sa.String(length=60), nullable=True),
        sa.Column("last_error_message", sa.Text(), nullable=True),
        sa.Column("cancellation_reason", sa.Text(), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("authorized_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("canceled_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "canceled_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
        sa.UniqueConstraint("idempotency_key", name="uq_fiscal_documents_idempotency_key"),
        sa.CheckConstraint("total_amount >= 0", name="ck_fiscal_docs_total_amount_nonneg"),
        sa.CheckConstraint("total_services >= 0", name="ck_fiscal_docs_total_services_nonneg"),
        sa.CheckConstraint("total_products >= 0", name="ck_fiscal_docs_total_products_nonneg"),
        sa.CheckConstraint("discount_amount >= 0", name="ck_fiscal_docs_discount_nonneg"),
    )
    op.create_index("ix_fiscal_documents_unit_id", "fiscal_documents", ["unit_id"])
    op.create_index("ix_fiscal_documents_work_order_id", "fiscal_documents", ["work_order_id"])
    op.create_index("ix_fiscal_documents_doc_type", "fiscal_documents", ["doc_type"])
    op.create_index("ix_fiscal_documents_status", "fiscal_documents", ["status"])
    op.create_index("ix_fiscal_documents_external_id", "fiscal_documents", ["external_id"])
    op.create_index("ix_fiscal_documents_access_key", "fiscal_documents", ["access_key"])
    op.create_index(
        "uq_fiscal_documents_active_wo_type",
        "fiscal_documents",
        ["unit_id", "work_order_id", "doc_type"],
        unique=True,
        postgresql_where=sa.text("status <> 'CANCELED'"),
    )

    # 4. fiscal_attempts
    op.create_table(
        "fiscal_attempts",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column(
            "fiscal_document_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("fiscal_documents.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("attempt_number", sa.Integer(), nullable=False),
        sa.Column("operation", sa.String(length=20), nullable=False),
        sa.Column("provider_name", sa.String(length=40), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("http_status", sa.Integer(), nullable=True),
        sa.Column("provider_code", sa.String(length=60), nullable=True),
        sa.Column("provider_message", sa.Text(), nullable=True),
        sa.Column(
            "response_summary_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column(
            "actor_user_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.func.now(),
        ),
    )
    op.create_index(
        "ix_fiscal_attempts_fiscal_document_id",
        "fiscal_attempts",
        ["fiscal_document_id"],
    )
    op.create_index("ix_fiscal_attempts_unit_id", "fiscal_attempts", ["unit_id"])
    op.create_index("ix_fiscal_attempts_created_at", "fiscal_attempts", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_fiscal_attempts_created_at", table_name="fiscal_attempts")
    op.drop_index("ix_fiscal_attempts_unit_id", table_name="fiscal_attempts")
    op.drop_index("ix_fiscal_attempts_fiscal_document_id", table_name="fiscal_attempts")
    op.drop_table("fiscal_attempts")

    op.drop_index("uq_fiscal_documents_active_wo_type", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_access_key", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_external_id", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_status", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_doc_type", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_work_order_id", table_name="fiscal_documents")
    op.drop_index("ix_fiscal_documents_unit_id", table_name="fiscal_documents")
    op.drop_table("fiscal_documents")

    op.drop_index("ix_fiscal_unit_configs_unit_id", table_name="fiscal_unit_configs")
    op.drop_table("fiscal_unit_configs")

    op.drop_column("work_order_items", "service_code")
