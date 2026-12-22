"""Add product_price_history table and allow optional client on receivables

Revision ID: 0010_production_enhancements
Revises: 0009_super_admin_role
Create Date: 2026-12-22 11:05:00.000000
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0010_production_enhancements"
down_revision = "0009_super_admin_role"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "product_price_history",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column(
            "unit_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("units.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "product_id",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("products.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("previous_cost_price", sa.Numeric(12, 2), nullable=True),
        sa.Column("new_cost_price", sa.Numeric(12, 2), nullable=False),
        sa.Column("previous_sale_price", sa.Numeric(12, 2), nullable=True),
        sa.Column("new_sale_price", sa.Numeric(12, 2), nullable=False),
        sa.Column("reason", sa.String(255), nullable=True),
        sa.Column(
            "created_by",
            postgresql.UUID(as_uuid=True),
            sa.ForeignKey("users.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            nullable=False,
            server_default=sa.text("now()"),
        ),
    )
    op.create_index(
        "ix_product_price_history_unit_product_created",
        "product_price_history",
        ["unit_id", "product_id", "created_at"],
    )

    # Segurança Supabase: ativa RLS e revoga anon/authenticated se existirem
    op.execute(
        """
        ALTER TABLE product_price_history ENABLE ROW LEVEL SECURITY;
        DO $$
        BEGIN
          IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            REVOKE ALL ON TABLE product_price_history FROM anon;
          END IF;
          IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            REVOKE ALL ON TABLE product_price_history FROM authenticated;
          END IF;
        END $$;
        """
    )

    # Fiado com cliente opcional + nome/telefone avulso opcional
    op.alter_column(
        "receivables",
        "client_id",
        existing_type=postgresql.UUID(as_uuid=True),
        nullable=True,
    )
    op.add_column(
        "receivables",
        sa.Column("customer_name", sa.String(150), nullable=True),
    )
    op.add_column(
        "receivables",
        sa.Column("customer_phone", sa.String(30), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("receivables", "customer_phone")
    op.drop_column("receivables", "customer_name")
    op.drop_index(
        "ix_product_price_history_unit_product_created",
        table_name="product_price_history",
    )
    op.drop_table("product_price_history")
