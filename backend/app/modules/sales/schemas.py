import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class SaleItemCreate(BaseModel):
    inventory_id: uuid.UUID
    quantity: float = Field(gt=0)
    unit_price: float | None = Field(default=None, ge=0)


class SaleCreate(BaseModel):
    shop_id: uuid.UUID
    customer_name: str | None = None
    customer_phone: str | None = None
    payment_method: str = "CASH"
    note: str | None = None
    items: list[SaleItemCreate] = Field(min_length=1)


class SaleItemOut(BaseModel):
    inventory_id: uuid.UUID
    variant_id: uuid.UUID
    quantity: float
    unit_price: float
    line_total: float
    remaining_stock: float


class SaleOut(BaseModel):
    sale_id: uuid.UUID
    shop_id: uuid.UUID
    created_at: datetime
    payment_method: str
    total_amount: float
    items: list[SaleItemOut]


class SaleRecordOut(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    variant_id: uuid.UUID | None = None
    product_name: str | None = None
    brand: str | None = None
    variant_label: str | None = None
    variant_name: str | None = None
    quantity_sold: float
    unit_selling_price: float
    line_total: float
    source: str
    payment_method: str | None = None
    sold_at: datetime