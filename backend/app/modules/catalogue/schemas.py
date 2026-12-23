from datetime import datetime
from decimal import Decimal
from typing import Any
import uuid

from pydantic import BaseModel, ConfigDict, Field


# ---------- Business Types (Platform Verticals) ----------

class BusinessTypeItem(BaseModel):
    slug: str
    label: str


# ---------- Shop Categories (100% Shopkeeper Owned) ----------

class ShopCategoryCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    description: str | None = None
    display_order: int = 0


class ShopCategoryUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    description: str | None = None
    display_order: int | None = None
    is_active: bool | None = None


class ShopCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    shop_id: uuid.UUID
    name: str
    slug: str
    description: str | None = None
    display_order: int
    is_active: bool
    product_count: int = 0
    created_at: datetime


# ---------- Product Images ----------

class ProductImageResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID
    variant_id: uuid.UUID | None = None
    image_url: str
    display_order: int
    is_primary: bool


# ---------- Product Variants ----------

class ProductVariantCreate(BaseModel):
    variant_label: str = Field(..., min_length=1, max_length=150)  # e.g. "XL • Black" or "1kg"
    attributes: dict[str, Any] = Field(default_factory=dict)       # e.g. {"size": "XL", "color": "Black"}
    sku: str | None = Field(default=None, max_length=100)
    price: Decimal = Field(..., ge=0)
    mrp: Decimal | None = Field(default=None, ge=0)
    is_default: bool = False
    # Initial inventory settings (automatically Inventory row create karega)
    initial_stock: Decimal = Field(default=Decimal("0"), ge=0)
    minimum_stock: Decimal = Field(default=Decimal("0"), ge=0)
    purchase_price: Decimal | None = Field(default=None, ge=0)
    is_public: bool = True
    price_is_public: bool = True
    stock_status_is_public: bool = True


class ProductVariantUpdate(BaseModel):
    variant_label: str | None = Field(default=None, min_length=1, max_length=150)
    attributes: dict[str, Any] | None = None
    sku: str | None = Field(default=None, max_length=100)
    price: Decimal | None = Field(default=None, ge=0)
    mrp: Decimal | None = Field(default=None, ge=0)
    is_default: bool | None = None
    is_active: bool | None = None


class ProductVariantResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    product_id: uuid.UUID
    sku: str | None = None
    variant_label: str
    attributes: dict[str, Any]
    price: Decimal
    mrp: Decimal | None = None
    is_default: bool
    is_active: bool
    stock_quantity: Decimal | None = None
    inventory_id: uuid.UUID | None = None


# ---------- Products (100% Shopkeeper Owned) ----------

class ProductCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    category_id: uuid.UUID | None = None
    brand: str | None = Field(default=None, max_length=120)
    description: str | None = None
    is_active: bool = True
    # Agar variants list empty hai to default_price se automatic "Standard" variant ban jayega
    default_price: Decimal | None = Field(default=None, ge=0)
    default_mrp: Decimal | None = Field(default=None, ge=0)
    initial_stock: Decimal = Field(default=Decimal("0"), ge=0)
    variants: list[ProductVariantCreate] = Field(default_factory=list)


class ProductUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    category_id: uuid.UUID | None = None
    clear_category: bool = False
    brand: str | None = Field(default=None, max_length=120)
    description: str | None = None
    is_active: bool | None = None


class ProductResponse(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    category_id: uuid.UUID | None = None
    category_name: str | None = None
    name: str
    slug: str
    brand: str | None = None
    description: str | None = None
    is_active: bool
    min_price: Decimal | None = None
    max_price: Decimal | None = None
    total_stock: Decimal = Decimal("0")
    primary_image_url: str | None = None
    variants: list[ProductVariantResponse] = Field(default_factory=list)
    images: list[ProductImageResponse] = Field(default_factory=list)
    created_at: datetime