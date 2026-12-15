import uuid
from pydantic import BaseModel, Field


class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    slug: str = Field(..., min_length=2, max_length=120)
    parent_category_id: uuid.UUID | None = None


class CategoryResponse(BaseModel):
    id: uuid.UUID
    parent_category_id: uuid.UUID | None
    name: str
    slug: str
    is_active: bool

    model_config = {"from_attributes": True}


class ProductCreate(BaseModel):
    category_id: uuid.UUID
    name: str = Field(..., min_length=2, max_length=200)
    brand: str | None = Field(default=None, max_length=120)
    description: str | None = None
    base_unit: str = Field(..., min_length=1, max_length=30)
    variant_name: str = Field(default="Default", min_length=1, max_length=150)
    attributes: dict = Field(default_factory=dict)
    sku: str | None = Field(default=None, max_length=100)
    barcode: str | None = Field(default=None, max_length=100)


class ProductVariantResponse(BaseModel):
    id: uuid.UUID
    product_id: uuid.UUID
    variant_name: str
    attributes: dict
    sku: str | None
    barcode: str | None
    is_active: bool

    model_config = {"from_attributes": True}


class ProductResponse(BaseModel):
    id: uuid.UUID
    category_id: uuid.UUID
    name: str
    normalized_name: str
    brand: str | None
    description: str | None
    base_unit: str
    is_active: bool
    default_variant: ProductVariantResponse | None = None

    model_config = {"from_attributes": True}
    
class ShopProductListingCreate(BaseModel):
    variant_id: uuid.UUID
    is_public: bool = True


class ShopProductListingResponse(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    variant_id: uuid.UUID
    is_public: bool

    model_config = {"from_attributes": True}
    
class ShopCategoryResponse(BaseModel):
    shop_id: uuid.UUID
    category_id: uuid.UUID
    category_name: str