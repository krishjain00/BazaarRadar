import uuid
from pydantic import BaseModel, ConfigDict


class AdminOverviewOut(BaseModel):
    total_users: int
    total_shops: int
    active_shops: int
    total_products: int
    total_inventory_items: int


class ShopStatusUpdate(BaseModel):
    status: str


class AdminShopOut(BaseModel):
    id: uuid.UUID
    name: str
    owner_name: str
    phone: str
    address_line: str
    city: str
    state: str
    status: str
    participation_mode: str
    inventory_count: int

    model_config = ConfigDict(from_attributes=True)