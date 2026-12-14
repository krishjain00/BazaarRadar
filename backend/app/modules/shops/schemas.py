import uuid
from pydantic import BaseModel, Field


class ShopCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    description: str | None = None
    phone: str = Field(..., min_length=6, max_length=15)
    whatsapp_number: str | None = Field(default=None, max_length=15)
    address_line: str = Field(..., min_length=3)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, max_length=10)
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    participation_mode: str = Field(default="BASIC", pattern="^(BASIC|INTELLIGENCE)$")
    show_products: bool = False
    show_prices: bool = False
    show_stock_status: bool = False


class ShopResponse(BaseModel):
    id: uuid.UUID
    created_by_user_id: uuid.UUID
    name: str
    description: str | None
    phone: str
    whatsapp_number: str | None
    address_line: str
    city: str
    state: str
    postal_code: str | None
    status: str
    participation_mode: str
    show_products: bool
    show_prices: bool
    show_stock_status: bool

    model_config = {"from_attributes": True}


class NearbyShopResponse(ShopResponse):
    distance_meters: float