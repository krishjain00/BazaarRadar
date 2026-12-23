import uuid

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from database.base import Base


class SalesRecord(Base):
    __tablename__ = "sales_records"

    __table_args__ = (
        CheckConstraint(
            "quantity_sold > 0",
            name="ck_sales_records_quantity_positive",
        ),
        CheckConstraint(
            "unit_selling_price >= 0",
            name="ck_sales_records_unit_selling_price_nonnegative",
        ),
        CheckConstraint(
            "source IN ('MANUAL', 'POS', 'IMPORT')",
            name="ck_sales_records_source",
        ),
        Index(
            "idx_sales_records_shop_variant_sold",
            "shop_id",
            "variant_id",
            "sold_at",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("shops.id"),
        nullable=False,
    )

    variant_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("product_variants.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    
    product_name_snapshot: Mapped[str | None] = mapped_column(
        String(200),
        nullable=True,
    )

    variant_label_snapshot: Mapped[str | None] = mapped_column(
        String(150),
        nullable=True,
    )

    quantity_sold: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    unit_selling_price: Mapped[float] = mapped_column(
        Numeric(12, 2),
        nullable=False,
    )

    source: Mapped[str] = mapped_column(
        String(30),
        nullable=False,
        default="MANUAL",
        server_default=text("'MANUAL'"),
    )

    sold_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )