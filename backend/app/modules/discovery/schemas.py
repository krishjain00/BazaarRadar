import uuid
from pydantic import BaseModel


class NearbyProductOffer(BaseModel):
    shop_id: uuid.UUID
    shop_name: str
    city: str | None
    phone: str | None
    whatsapp_number: str | None
    distance_meters: float

    product_id: uuid.UUID
    product_name: str
    brand: str | None
    base_unit: str

    variant_id: uuid.UUID
    variant_name: str

    inventory_id: uuid.UUID | None = None
    stock_quantity: float | None = None
    in_stock: bool | None = None
    selling_price: float | None = None