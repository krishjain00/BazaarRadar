import uuid
from typing import Any

from pydantic import BaseModel, Field


class NearbyProductOffer(BaseModel):
    shop_id: uuid.UUID
    shop_name: str
    business_type: str = "general"
    city: str | None = None
    phone: str | None = None
    whatsapp_number: str | None = None
    distance_meters: float

    product_id: uuid.UUID
    product_name: str
    brand: str | None = None
    category_name: str | None = None
    primary_image_url: str | None = None

    variant_id: uuid.UUID
    variant_label: str
    variant_name: str  # legacy alias (same as variant_label)
    attributes: dict[str, Any] = Field(default_factory=dict)

    inventory_id: uuid.UUID | None = None
    stock_quantity: float | None = None
    in_stock: bool | None = None
    selling_price: float | None = None
    mrp: float | None = None