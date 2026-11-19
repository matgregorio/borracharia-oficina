"""Inventory module tables (suppliers, products, stock_movements)

Revision ID: 0003_inventory_module
Revises: 0002_clients_and_vehicles
Create Date: 2026-11-15 21:30:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0003_inventory_module"
down_revision: Union[str, None] = "0002_clients_and_vehicles"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. suppliers
    op.create_table(
        "suppliers",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("phone", sa.String(length=30), nullable=True),
        sa.Column("cpf_cnpj", sa.String(length=20), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column(
            "is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.ForeignKeyConstraint(["unit_id"], ["units.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_suppliers_unit_id", "suppliers", ["unit_id"])
    op.create_index("ix_suppliers_name", "suppliers", ["name"])

    # 2. products
    op.create_table(
        "products",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("sku", sa.String(length=60), nullable=True),
        sa.Column("name", sa.String(length=150), nullable=False),
        sa.Column("category", sa.String(length=30), nullable=False),
        sa.Column(
            "is_tire", sa.Boolean(), nullable=False, server_default=sa.text("false")
        ),
        sa.Column("tire_measure", sa.String(length=40), nullable=True),
        sa.Column("tire_brand", sa.String(length=80), nullable=True),
        sa.Column("tire_model", sa.String(length=80), nullable=True),
        sa.Column("tire_condition", sa.String(length=20), nullable=True),
        sa.Column(
            "cost_price",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
            server_default=sa.text("0.00"),
        ),
        sa.Column(
            "sale_price",
            sa.Numeric(precision=12, scale=2),
            nullable=False,
        ),
        sa.Column(
            "stock_quantity",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column(
            "min_stock_quantity",
            sa.Integer(),
            nullable=False,
            server_default=sa.text("0"),
        ),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("location", sa.String(length=80), nullable=True),
        sa.Column(
            "unit_measure",
            sa.String(length=10),
            nullable=False,
            server_default=sa.text("'UN'"),
        ),
        sa.Column("ncm", sa.String(length=10), nullable=True),
        sa.Column("cfop", sa.String(length=10), nullable=True),
        sa.Column("cest", sa.String(length=10), nullable=True),
        sa.Column(
            "is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")
        ),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "stock_quantity >= 0", name="ck_products_stock_quantity_nonneg"
        ),
        sa.CheckConstraint(
            "min_stock_quantity >= 0", name="ck_products_min_stock_quantity_nonneg"
        ),
        sa.CheckConstraint("cost_price >= 0", name="ck_products_cost_price_nonneg"),
        sa.CheckConstraint("sale_price >= 0", name="ck_products_sale_price_nonneg"),
        sa.ForeignKeyConstraint(["unit_id"], ["units.id"]),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_products_unit_id", "products", ["unit_id"])
    op.create_index("ix_products_sku", "products", ["sku"])
    op.create_index("ix_products_name", "products", ["name"])
    op.create_index("ix_products_category", "products", ["category"])
    op.create_index("ix_products_tire_measure", "products", ["tire_measure"])
    op.create_index("ix_products_tire_brand", "products", ["tire_brand"])
    op.create_index(
        "uq_products_unit_sku",
        "products",
        ["unit_id", "sku"],
        unique=True,
        postgresql_where=sa.text("sku IS NOT NULL"),
    )

    # 3. stock_movements
    op.create_table(
        "stock_movements",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("product_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("movement_type", sa.String(length=30), nullable=False),
        sa.Column("quantity_delta", sa.Integer(), nullable=False),
        sa.Column("previous_quantity", sa.Integer(), nullable=False),
        sa.Column("new_quantity", sa.Integer(), nullable=False),
        sa.Column(
            "unit_cost",
            sa.Numeric(precision=12, scale=2),
            nullable=True,
        ),
        sa.Column("supplier_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("invoice_number", sa.String(length=60), nullable=True),
        sa.Column("reason", sa.String(length=255), nullable=False),
        sa.Column("reference_type", sa.String(length=40), nullable=True),
        sa.Column("reference_id", sa.String(length=80), nullable=True),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "new_quantity >= 0", name="ck_stock_movements_new_quantity_nonneg"
        ),
        sa.ForeignKeyConstraint(["unit_id"], ["units.id"]),
        sa.ForeignKeyConstraint(["product_id"], ["products.id"]),
        sa.ForeignKeyConstraint(["supplier_id"], ["suppliers.id"]),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_stock_movements_unit_id", "stock_movements", ["unit_id"])
    op.create_index("ix_stock_movements_product_id", "stock_movements", ["product_id"])
    op.create_index(
        "ix_stock_movements_movement_type", "stock_movements", ["movement_type"]
    )
    op.create_index("ix_stock_movements_created_at", "stock_movements", ["created_at"])


def downgrade() -> None:
    op.drop_index("ix_stock_movements_created_at", table_name="stock_movements")
    op.drop_index("ix_stock_movements_movement_type", table_name="stock_movements")
    op.drop_index("ix_stock_movements_product_id", table_name="stock_movements")
    op.drop_index("ix_stock_movements_unit_id", table_name="stock_movements")
    op.drop_table("stock_movements")

    op.drop_index("uq_products_unit_sku", table_name="products")
    op.drop_index("ix_products_tire_brand", table_name="products")
    op.drop_index("ix_products_tire_measure", table_name="products")
    op.drop_index("ix_products_category", table_name="products")
    op.drop_index("ix_products_name", table_name="products")
    op.drop_index("ix_products_sku", table_name="products")
    op.drop_index("ix_products_unit_id", table_name="products")
    op.drop_table("products")

    op.drop_index("ix_suppliers_name", table_name="suppliers")
    op.drop_index("ix_suppliers_unit_id", table_name="suppliers")
    op.drop_table("suppliers")
