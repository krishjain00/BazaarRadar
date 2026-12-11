import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Inventory(Base):
    __tablename__ = "inventory"

    __table_args__ = (
        UniqueConstraint(
            "shop_id",
            "variant_id",
            name="uq_inventory_shop_variant",
        ),
        ForeignKeyConstraint(
            ["shop_id", "variant_id"],
            [
                "shop_product_listings.shop_id",
                "shop_product_listings.variant_id",
            ],
            ondelete="CASCADE",
            name="fk_inventory_shop_listing",
        ),
        CheckConstraint(
            "stock_quantity >= 0",
            name="ck_inventory_stock_nonnegative",
        ),
        CheckConstraint(
            "selling_price >= 0",
            name="ck_inventory_selling_price_nonnegative",
        ),
        CheckConstraint(
            "purchase_price IS NULL OR purchase_price >= 0",
            name="ck_inventory_purchase_price_nonnegative",
        ),
        CheckConstraint(
            "minimum_stock >= 0",
            name="ck_inventory_minimum_stock_nonnegative",
        ),
        CheckConstraint(
            "minimum_order_quantity > 0",
            name="ck_inventory_minimum_order_quantity_positive",
        ),
        CheckConstraint(
            "lead_time_days >= 0",
            name="ck_inventory_lead_time_nonnegative",
        ),
        Index("idx_inventory_variant", "variant_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        nullable=False,
    )

    variant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        nullable=False,
    )

    stock_quantity: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    selling_price: Mapped[float] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    purchase_price: Mapped[float | None] = mapped_column(
        Numeric(12, 2),
        nullable=True,
    )

    minimum_stock: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    minimum_order_quantity: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
        default=1,
        server_default=text("1"),
    )

    lead_time_days: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
        default=0,
        server_default=text("0"),
    )

    is_public: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    price_is_public: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    stock_status_is_public: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("true"),
    )

    last_verified_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    updated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )


class InventoryEvent(Base):
    __tablename__ = "inventory_events"

    __table_args__ = (
        CheckConstraint(
            "event_type IN ('STOCK_ADDED', 'STOCK_REMOVED', "
            "'STOCK_CORRECTED', 'SALE', 'CSV_IMPORT')",
            name="ck_inventory_events_event_type",
        ),
        CheckConstraint(
            "previous_stock >= 0",
            name="ck_inventory_events_previous_stock",
        ),
        CheckConstraint(
            "new_stock >= 0",
            name="ck_inventory_events_new_stock",
        ),
        Index(
            "idx_inventory_events_inventory_created",
            "inventory_id",
            "created_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    inventory_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("inventory.id"),
        nullable=False,
    )

    updated_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    event_type: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    quantity_change: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    previous_stock: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    new_stock: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    source: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
    )

    note: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )