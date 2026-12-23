import uuid

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column
from geoalchemy2 import Geography

from database.base import Base


class Shop(Base):
    __tablename__ = "shops"

    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'ACTIVE', 'SUSPENDED')",
            name="ck_shops_status",
        ),
        CheckConstraint(
            "participation_mode IN ('BASIC', 'INTELLIGENCE')",
            name="ck_shops_participation_mode",
        ),
        Index("idx_shops_location", "location", postgresql_using="gist"),
        Index("idx_shops_city_status", "city", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    created_by_user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=False,
    )

    name: Mapped[str] = mapped_column(String(150), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    business_type: Mapped[str] = mapped_column(
        String(80),
        nullable=False,
        default="general",
        server_default=text("'general'"),
        index=True,
    )

    phone: Mapped[str] = mapped_column(String(15), nullable=False)
    whatsapp_number: Mapped[str | None] = mapped_column(
        String(15),
        nullable=True,
    )

    address_line: Mapped[str] = mapped_column(Text, nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    state: Mapped[str] = mapped_column(String(100), nullable=False)
    postal_code: Mapped[str | None] = mapped_column(String(10), nullable=True)

    location: Mapped[object] = mapped_column(
        Geography(
            geometry_type="POINT",
            srid=4326,
            spatial_index=False,
        ),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="PENDING",
        server_default=text("'PENDING'"),
    )

    participation_mode: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="BASIC",
        server_default=text("'BASIC'"),
    )

    show_products: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    show_prices: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
    )

    show_stock_status: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default=text("false"),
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


class ShopMember(Base):
    __tablename__ = "shop_members"

    __table_args__ = (
        CheckConstraint(
            "shop_role IN ('OWNER', 'MANAGER', 'STAFF')",
            name="ck_shop_members_role",
        ),
        Index(
            "uq_shop_members_shop_user",
            "shop_id",
            "user_id",
            unique=True,
        ),
        Index(
            "uq_shop_members_one_owner_per_shop",
            "shop_id",
            unique=True,
            postgresql_where=text("shop_role = 'OWNER'"),
        ),
        Index("idx_shop_members_user", "user_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    shop_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("shops.id", ondelete="CASCADE"),
        nullable=False,
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )

    shop_role: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="STAFF",
        server_default=text("'STAFF'"),
    )

    joined_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )