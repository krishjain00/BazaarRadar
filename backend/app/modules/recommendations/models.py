import uuid

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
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


class RecommendationRun(Base):
    __tablename__ = "recommendation_runs"

    __table_args__ = (
        CheckConstraint(
            "status IN ('PENDING', 'COMPLETED', 'FAILED')",
            name="ck_recommendation_runs_status",
        ),
        CheckConstraint(
            "data_from <= data_to",
            name="ck_recommendation_runs_date_range",
        ),
        Index(
            "idx_recommendation_runs_shop_generated",
            "shop_id",
            "generated_at",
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

    created_by_user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    model_version: Mapped[str] = mapped_column(
        String(100),
        nullable=False,
    )

    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="PENDING",
        server_default=text("'PENDING'"),
    )

    data_from: Mapped[Date] = mapped_column(
        Date,
        nullable=False,
    )

    data_to: Mapped[Date] = mapped_column(
        Date,
        nullable=False,
    )

    generated_at: Mapped[DateTime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )


class RecommendationItem(Base):
    __tablename__ = "recommendation_items"

    __table_args__ = (
        UniqueConstraint(
            "run_id",
            "variant_id",
            name="uq_recommendation_items_run_variant",
        ),
        CheckConstraint(
            "current_stock >= 0",
            name="ck_recommendation_items_current_stock",
        ),
        CheckConstraint(
            "average_daily_demand IS NULL OR average_daily_demand >= 0",
            name="ck_recommendation_items_average_daily_demand",
        ),
        CheckConstraint(
            "forecast_demand IS NULL OR forecast_demand >= 0",
            name="ck_recommendation_items_forecast_demand",
        ),
        CheckConstraint(
            "reorder_point IS NULL OR reorder_point >= 0",
            name="ck_recommendation_items_reorder_point",
        ),
        CheckConstraint(
            "suggested_quantity >= 0",
            name="ck_recommendation_items_suggested_quantity",
        ),
        CheckConstraint(
            "risk_level IN ('LOW', 'MEDIUM', 'HIGH')",
            name="ck_recommendation_items_risk_level",
        ),
        CheckConstraint(
            "decision_status IN ('PENDING', 'ACCEPTED', 'IGNORED', 'MODIFIED')",
            name="ck_recommendation_items_decision_status",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
        server_default=text("gen_random_uuid()"),
    )

    run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("recommendation_runs.id", ondelete="CASCADE"),
        nullable=False,
    )

    variant_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("product_variants.id"),
        nullable=False,
    )

    current_stock: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    average_daily_demand: Mapped[float | None] = mapped_column(
        Numeric(12, 3),
        nullable=True,
    )

    forecast_demand: Mapped[float | None] = mapped_column(
        Numeric(12, 3),
        nullable=True,
    )

    reorder_point: Mapped[float | None] = mapped_column(
        Numeric(12, 3),
        nullable=True,
    )

    suggested_quantity: Mapped[float] = mapped_column(
        Numeric(12, 3),
        nullable=False,
    )

    risk_level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    explanation: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )

    decision_status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="PENDING",
        server_default=text("'PENDING'"),
    )

    decided_at: Mapped[DateTime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )