import uuid
from pydantic import BaseModel


class AdminOverviewOut(BaseModel):
    total_users: int
    total_shops: int
    active_shops: int
    total_products: int
    total_inventory_items: int


class ShopStatusUpdate(BaseModel):
    status: str