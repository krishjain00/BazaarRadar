import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.admin.schemas import AdminOverviewOut
from database.models.catalogue import Product
from database.models.inventory import Inventory
from database.models.shops import Shop
from database.models.users import User


def get_admin_overview(db: Session) -> AdminOverviewOut:
    total_users = db.scalar(select(func.count(User.id))) or 0
    total_shops = db.scalar(select(func.count(Shop.id))) or 0
    active_shops = (
        db.scalar(select(func.count(Shop.id)).where(Shop.status == "ACTIVE")) or 0
    )
    total_products = db.scalar(select(func.count(Product.id))) or 0
    total_inventory_items = db.scalar(select(func.count(Inventory.id))) or 0

    return AdminOverviewOut(
        total_users=int(total_users),
        total_shops=int(total_shops),
        active_shops=int(active_shops),
        total_products=int(total_products),
        total_inventory_items=int(total_inventory_items),
    )


def update_shop_status(db: Session, shop_id: uuid.UUID, new_status: str) -> Shop:
    shop = db.get(Shop, shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shop not found",
        )
    shop.status = new_status.strip().upper()
    db.commit()
    db.refresh(shop)
    return shop