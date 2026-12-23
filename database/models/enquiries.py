import uuid

from sqlalchemy import (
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
from database.base import Base


class Enquiry(Base):
    __tablename__ = "enquiries"

    __table_args__ = (
        CheckConstraint(
            "status IN ('NEW', 'CONTACTED', 'CLOSED')",
            name="ck_enquiries_status",
        ),
        CheckConstraint(
            "customer_user_id IS NOT NULL OR guest_phone IS NOT NULL",
            name="ck_enquiries_customer_or_guest_phone",
        ),
        Index(
            "idx_enquiries_shop_created",
            "shop_id",
            "created_at",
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
        ForeignKey("shops.id", ondelete="CASCADE"),
        nullable=False,
    )

    customer_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    variant_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("product_variants.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    guest_name: Mapped[str | None] = mapped_column(
        String(100),
        nullable=True,
    )

    guest_phone: Mapped[str | None] = mapped_column(
        String(15),
        nullable=True,
    )

    message: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="NEW",
        server_default=text("'NEW'"),
    )

    created_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )