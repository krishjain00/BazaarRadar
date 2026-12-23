"""shop_owned_catalogue_with_variants

Revision ID: a67b846ae3a2
Revises: 236313959e34
Create Date: 2026-12-23 15:32:10.777427

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a67b846ae3a2'
down_revision: Union[str, Sequence[str], None] = '236313959e34'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Clear old global-catalogue test rows so NOT NULL shop_id/price columns migrate cleanly.
    # users and shops tables are untouched.
    op.execute(
        "TRUNCATE TABLE inventory_events, inventory, sales_records, "
        "enquiries, product_variants, products, shop_categories CASCADE;"
    )

    # 1. Shops: add business_type
    op.add_column(
        'shops',
        sa.Column(
            'business_type',
            sa.String(length=80),
            server_default=sa.text("'general'"),
            nullable=False,
        ),
    )
    op.create_index(op.f('ix_shops_business_type'), 'shops', ['business_type'], unique=False)

    # 2. Recreate shop_categories as shop-owned category table (with proper id PK)
    op.drop_constraint(op.f('products_category_id_fkey'), 'products', type_='foreignkey')
    op.drop_table('shop_categories')
    op.create_table(
        'shop_categories',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('shop_id', sa.UUID(), nullable=False),
        sa.Column('name', sa.String(length=120), nullable=False),
        sa.Column('slug', sa.String(length=140), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('display_order', sa.Integer(), server_default=sa.text('0'), nullable=False),
        sa.Column('is_active', sa.Boolean(), server_default=sa.text('true'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ['shop_id'], ['shops.id'], ondelete='CASCADE', name='fk_shop_categories_shop_id'
        ),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('shop_id', 'slug', name='uq_shop_category_shop_slug'),
    )
    op.create_index(op.f('ix_shop_categories_shop_id'), 'shop_categories', ['shop_id'], unique=False)

    # 3. Update products to be shop-owned
    op.add_column('products', sa.Column('shop_id', sa.UUID(), nullable=False))
    op.add_column('products', sa.Column('slug', sa.String(length=220), nullable=False))
    op.add_column(
        'products',
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.add_column('products', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))
    op.alter_column('products', 'category_id', existing_type=sa.UUID(), nullable=True)
    op.drop_index(
        op.f('idx_products_brand_trgm'),
        table_name='products',
        postgresql_ops={'brand': 'gin_trgm_ops'},
        postgresql_using='gin',
    )
    op.drop_index(op.f('idx_products_category'), table_name='products')
    op.drop_index(
        op.f('idx_products_name_trgm'),
        table_name='products',
        postgresql_ops={'name': 'gin_trgm_ops'},
        postgresql_using='gin',
    )
    op.create_index(op.f('ix_products_category_id'), 'products', ['category_id'], unique=False)
    op.create_index('ix_products_shop_active', 'products', ['shop_id', 'is_active'], unique=False)
    op.create_index(op.f('ix_products_shop_id'), 'products', ['shop_id'], unique=False)
    op.create_unique_constraint('uq_product_shop_slug', 'products', ['shop_id', 'slug'])
    op.create_foreign_key(
        'fk_products_shop_id', 'products', 'shops', ['shop_id'], ['id'], ondelete='CASCADE'
    )
    op.create_foreign_key(
        'fk_products_category_id', 'products', 'shop_categories', ['category_id'], ['id'], ondelete='SET NULL'
    )
    op.drop_column('products', 'normalized_name')
    op.drop_column('products', 'base_unit')

    # 4. Update product_variants
    op.add_column(
        'product_variants',
        sa.Column('variant_label', sa.String(length=150), server_default=sa.text("'Standard'"), nullable=False),
    )
    op.add_column('product_variants', sa.Column('price', sa.Numeric(precision=10, scale=2), nullable=False))
    op.add_column('product_variants', sa.Column('mrp', sa.Numeric(precision=10, scale=2), nullable=True))
    op.add_column(
        'product_variants',
        sa.Column('is_default', sa.Boolean(), server_default=sa.text('false'), nullable=False),
    )
    op.add_column(
        'product_variants',
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.add_column(
        'product_variants',
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
    )
    op.add_column('product_variants', sa.Column('deleted_at', sa.DateTime(timezone=True), nullable=True))
    op.drop_index(op.f('idx_product_variants_product'), table_name='product_variants')
    op.drop_index(
        op.f('uq_product_variants_barcode'),
        table_name='product_variants',
        postgresql_where='(barcode IS NOT NULL)',
    )
    op.drop_index(
        op.f('uq_product_variants_sku'),
        table_name='product_variants',
        postgresql_where='(sku IS NOT NULL)',
    )
    op.create_index(op.f('ix_product_variants_product_id'), 'product_variants', ['product_id'], unique=False)
    op.drop_constraint(op.f('product_variants_product_id_fkey'), 'product_variants', type_='foreignkey')
    op.create_foreign_key(
        'fk_product_variants_product_id',
        'product_variants',
        'products',
        ['product_id'],
        ['id'],
        ondelete='CASCADE',
    )
    op.drop_column('product_variants', 'barcode')
    op.drop_column('product_variants', 'variant_name')

    # 5. Create product_images
    op.create_table(
        'product_images',
        sa.Column('id', sa.UUID(), nullable=False),
        sa.Column('product_id', sa.UUID(), nullable=False),
        sa.Column('variant_id', sa.UUID(), nullable=True),
        sa.Column('image_url', sa.String(length=500), nullable=False),
        sa.Column('display_order', sa.Integer(), server_default=sa.text('0'), nullable=False),
        sa.Column('is_primary', sa.Boolean(), server_default=sa.text('false'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False),
        sa.ForeignKeyConstraint(['product_id'], ['products.id'], ondelete='CASCADE', name='fk_product_images_product_id'),
        sa.ForeignKeyConstraint(['variant_id'], ['product_variants.id'], ondelete='SET NULL', name='fk_product_images_variant_id'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_product_images_product_id'), 'product_images', ['product_id'], unique=False)
    op.create_index(op.f('ix_product_images_variant_id'), 'product_images', ['variant_id'], unique=False)

    # 6. Update inventory & inventory_events FKs
    op.create_index('idx_inventory_shop', 'inventory', ['shop_id'], unique=False)
    op.drop_constraint(op.f('fk_inventory_shop_listing'), 'inventory', type_='foreignkey')
    op.create_foreign_key(
        'fk_inventory_shop_id', 'inventory', 'shops', ['shop_id'], ['id'], ondelete='CASCADE'
    )
    op.create_foreign_key(
        'fk_inventory_variant_id', 'inventory', 'product_variants', ['variant_id'], ['id'], ondelete='CASCADE'
    )
    op.drop_constraint(op.f('inventory_events_inventory_id_fkey'), 'inventory_events', type_='foreignkey')
    op.create_foreign_key(
        'fk_inventory_events_inventory_id',
        'inventory_events',
        'inventory',
        ['inventory_id'],
        ['id'],
        ondelete='CASCADE',
    )

    # 7. Update enquiries & sales_records FKs + snapshots
    op.create_index(op.f('ix_enquiries_variant_id'), 'enquiries', ['variant_id'], unique=False)
    op.drop_constraint(op.f('enquiries_variant_id_fkey'), 'enquiries', type_='foreignkey')
    op.create_foreign_key(
        'fk_enquiries_variant_id', 'enquiries', 'product_variants', ['variant_id'], ['id'], ondelete='SET NULL'
    )

    op.add_column('sales_records', sa.Column('product_name_snapshot', sa.String(length=200), nullable=True))
    op.add_column('sales_records', sa.Column('variant_label_snapshot', sa.String(length=150), nullable=True))
    op.alter_column('sales_records', 'variant_id', existing_type=sa.UUID(), nullable=True)
    op.create_index(op.f('ix_sales_records_variant_id'), 'sales_records', ['variant_id'], unique=False)
    op.drop_constraint(op.f('sales_records_variant_id_fkey'), 'sales_records', type_='foreignkey')
    op.create_foreign_key(
        'fk_sales_records_variant_id', 'sales_records', 'product_variants', ['variant_id'], ['id'], ondelete='SET NULL'
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('fk_sales_records_variant_id', 'sales_records', type_='foreignkey')
    op.create_foreign_key(op.f('sales_records_variant_id_fkey'), 'sales_records', 'product_variants', ['variant_id'], ['id'])
    op.drop_index(op.f('ix_sales_records_variant_id'), table_name='sales_records')
    op.alter_column('sales_records', 'variant_id', existing_type=sa.UUID(), nullable=False)
    op.drop_column('sales_records', 'variant_label_snapshot')
    op.drop_column('sales_records', 'product_name_snapshot')

    op.drop_constraint('fk_enquiries_variant_id', 'enquiries', type_='foreignkey')
    op.create_foreign_key(op.f('enquiries_variant_id_fkey'), 'enquiries', 'product_variants', ['variant_id'], ['id'])
    op.drop_index(op.f('ix_enquiries_variant_id'), table_name='enquiries')

    op.drop_constraint('fk_inventory_events_inventory_id', 'inventory_events', type_='foreignkey')
    op.create_foreign_key(op.f('inventory_events_inventory_id_fkey'), 'inventory_events', 'inventory', ['inventory_id'], ['id'])
    op.drop_constraint('fk_inventory_variant_id', 'inventory', type_='foreignkey')
    op.drop_constraint('fk_inventory_shop_id', 'inventory', type_='foreignkey')
    op.create_foreign_key(
        op.f('fk_inventory_shop_listing'),
        'inventory',
        'shop_product_listings',
        ['shop_id', 'variant_id'],
        ['shop_id', 'variant_id'],
        ondelete='CASCADE',
    )
    op.drop_index('idx_inventory_shop', table_name='inventory')

    op.drop_index(op.f('ix_product_images_variant_id'), table_name='product_images')
    op.drop_index(op.f('ix_product_images_product_id'), table_name='product_images')
    op.drop_table('product_images')

    op.add_column('product_variants', sa.Column('variant_name', sa.VARCHAR(length=150), server_default=sa.text("'Default'::character varying"), autoincrement=False, nullable=False))
    op.add_column('product_variants', sa.Column('barcode', sa.VARCHAR(length=100), autoincrement=False, nullable=True))
    op.drop_constraint('fk_product_variants_product_id', 'product_variants', type_='foreignkey')
    op.create_foreign_key(op.f('product_variants_product_id_fkey'), 'product_variants', 'products', ['product_id'], ['id'])
    op.drop_index(op.f('ix_product_variants_product_id'), table_name='product_variants')
    op.create_index(op.f('uq_product_variants_sku'), 'product_variants', ['sku'], unique=True, postgresql_where='(sku IS NOT NULL)')
    op.create_index(op.f('uq_product_variants_barcode'), 'product_variants', ['barcode'], unique=True, postgresql_where='(barcode IS NOT NULL)')
    op.create_index(op.f('idx_product_variants_product'), 'product_variants', ['product_id'], unique=False)
    op.drop_column('product_variants', 'deleted_at')
    op.drop_column('product_variants', 'updated_at')
    op.drop_column('product_variants', 'created_at')
    op.drop_column('product_variants', 'is_default')
    op.drop_column('product_variants', 'mrp')
    op.drop_column('product_variants', 'price')
    op.drop_column('product_variants', 'variant_label')

    op.add_column('products', sa.Column('base_unit', sa.VARCHAR(length=30), autoincrement=False, nullable=False))
    op.add_column('products', sa.Column('normalized_name', sa.VARCHAR(length=200), autoincrement=False, nullable=False))
    op.drop_constraint('fk_products_category_id', 'products', type_='foreignkey')
    op.drop_constraint('fk_products_shop_id', 'products', type_='foreignkey')
    op.create_foreign_key(op.f('products_category_id_fkey'), 'products', 'categories', ['category_id'], ['id'])
    op.drop_constraint('uq_product_shop_slug', 'products', type_='unique')
    op.drop_index(op.f('ix_products_shop_id'), table_name='products')
    op.drop_index('ix_products_shop_active', table_name='products')
    op.drop_index(op.f('ix_products_category_id'), table_name='products')
    op.create_index(op.f('idx_products_name_trgm'), 'products', ['name'], unique=False, postgresql_ops={'name': 'gin_trgm_ops'}, postgresql_using='gin')
    op.create_index(op.f('idx_products_category'), 'products', ['category_id'], unique=False)
    op.create_index(op.f('idx_products_brand_trgm'), 'products', ['brand'], unique=False, postgresql_ops={'brand': 'gin_trgm_ops'}, postgresql_using='gin')
    op.alter_column('products', 'category_id', existing_type=sa.UUID(), nullable=False)
    op.drop_column('products', 'deleted_at')
    op.drop_column('products', 'updated_at')
    op.drop_column('products', 'slug')
    op.drop_column('products', 'shop_id')

    op.drop_index(op.f('ix_shop_categories_shop_id'), table_name='shop_categories')
    op.drop_table('shop_categories')
    op.create_table(
        'shop_categories',
        sa.Column('shop_id', sa.UUID(), nullable=False),
        sa.Column('category_id', sa.UUID(), nullable=False),
        sa.ForeignKeyConstraint(['category_id'], ['categories.id'], ondelete='CASCADE', name=op.f('shop_categories_category_id_fkey')),
        sa.ForeignKeyConstraint(['shop_id'], ['shops.id'], ondelete='CASCADE', name=op.f('shop_categories_shop_id_fkey')),
        sa.PrimaryKeyConstraint('shop_id', 'category_id'),
    )

    op.drop_index(op.f('ix_shops_business_type'), table_name='shops')
    op.drop_column('shops', 'business_type')