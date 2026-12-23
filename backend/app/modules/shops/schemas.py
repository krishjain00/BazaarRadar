import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

BusinessType = Literal[
    "clothing",
    "groceries",
    "electronics",
    "footwear",
    "bakery",
    "pharmacy",
    "home_decor",
    "stationery",
    "general",
]


class ShopCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=150)
    business_type: BusinessType = "general"
    description: str | None = None
    phone: str = Field(..., min_length=6, max_length=15)
    whatsapp_number: str | None = Field(default=None, max_length=15)
    address_line: str = Field(..., min_length=3)
    city: str = Field(..., min_length=2, max_length=100)
    state: str = Field(..., min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, max_length=10)

    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)

    participation_mode: Literal["BASIC", "INTELLIGENCE"] = "BASIC"

    show_products: bool = False
    show_prices: bool = False
    show_stock_status: bool = False

    @field_validator("business_type", mode="before")
    @classmethod
    def normalize_business_type(cls, value: str | None) -> str:
        if not value:
            return "general"
        return str(value).strip().lower()

    @field_validator("name", "phone", "address_line", "city", "state")
    @classmethod
    def strip_required_strings(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value

    @field_validator("description", "whatsapp_number", "postal_code")
    @classmethod
    def strip_optional_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class ShopResponse(BaseModel):
    id: uuid.UUID
    name: str
    business_type: str = "general"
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

    model_config = ConfigDict(from_attributes=True)


class NearbyShopResponse(ShopResponse):
    distance_meters: float


class MyShopResponse(ShopResponse):
    shop_role: str
    joined_at: datetime


class ShopMemberAddRequest(BaseModel):
    email: EmailStr
    shop_role: Literal["STAFF", "MANAGER"] = "STAFF"


class ShopMemberResponse(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    user_id: uuid.UUID
    shop_role: str
    joined_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ShopUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=150)
    business_type: BusinessType | None = None
    description: str | None = None
    phone: str | None = Field(default=None, min_length=6, max_length=15)
    whatsapp_number: str | None = Field(default=None, max_length=15)
    address_line: str | None = Field(default=None, min_length=3)
    city: str | None = Field(default=None, min_length=2, max_length=100)
    state: str | None = Field(default=None, min_length=2, max_length=100)
    postal_code: str | None = Field(default=None, max_length=10)
    participation_mode: Literal["BASIC", "INTELLIGENCE"] | None = None
    show_products: bool | None = None
    show_prices: bool | None = None
    show_stock_status: bool | None = None

    @field_validator("business_type", mode="before")
    @classmethod
    def normalize_optional_business_type(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = str(value).strip().lower()
        return cleaned or None

    @field_validator("name", "phone", "address_line", "city", "state")
    @classmethod
    def strip_non_empty_if_set(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value

    @field_validator("description", "whatsapp_number", "postal_code")
    @classmethod
    def strip_optional_strings(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None