import uuid
from pydantic import BaseModel, Field


class InventoryUpsert(BaseModel):
    shop_id: uuid.UUID
    variant_id: uuid.UUID
    stock_quantity: float = Field(..., ge=0)
    selling_price: float = Field(..., ge=0)
    purchase_price: float | None = Field(default=None, ge=0)
    minimum_stock: float = Field(default=0, ge=0)
    minimum_order_quantity: float = Field(default=1, gt=0)
    lead_time_days: int = Field(default=0, ge=0)
    is_public: bool = True
    price_is_public: bool = True
    stock_status_is_public: bool = True
    note: str | None = None


class StockAdjustRequest(BaseModel):
    event_type: str = Field(
        ...,
        pattern="^(STOCK_ADDED|STOCK_REMOVED|STOCK_CORRECTED|SALE|CSV_IMPORT)$",
    )
    quantity: float = Field(..., ge=0)
    source: str = Field(default="MANUAL_API", min_length=2, max_length=30)
    note: str | None = None


class InventoryResponse(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    variant_id: uuid.UUID
    stock_quantity: float
    selling_price: float
    purchase_price: float | None
    minimum_stock: float
    minimum_order_quantity: float
    lead_time_days: int
    is_public: bool
    price_is_public: bool
    stock_status_is_public: bool
    is_active: bool

    model_config = {"from_attributes": True}