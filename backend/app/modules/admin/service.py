import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.admin.schemas import AdminOverviewOut, AdminShopOut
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
    total_products = (
        db.scalar(
            select(func.count(Product.id)).where(Product.deleted_at.is_(None))
        )
        or 0
    )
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

def list_admin_shops(
    db: Session,
    status_filter: str | None = None,
) -> list[AdminShopOut]:
    inv_counts = (
        select(
            Inventory.shop_id.label("shop_id"),
            func.count(Inventory.id).label("inventory_count"),
        )
        .group_by(Inventory.shop_id)
        .subquery()
    )

    stmt = (
        select(
            Shop,
            User.name.label("owner_name"),
            func.coalesce(inv_counts.c.inventory_count, 0).label("inventory_count"),
        )
        .outerjoin(User, User.id == Shop.created_by_user_id)
        .outerjoin(inv_counts, inv_counts.c.shop_id == Shop.id)
    )

    if status_filter and status_filter.strip():
        stmt = stmt.where(Shop.status == status_filter.strip().upper())

    stmt = stmt.order_by(Shop.name.asc())
    rows = db.execute(stmt).all()

    return [
        AdminShopOut(
            id=shop.id,
            name=shop.name,
            owner_name=owner_name or "Shop Owner",
            phone=shop.phone,
            address_line=shop.address_line,
            city=shop.city,
            state=shop.state,
            status=shop.status,
            participation_mode=shop.participation_mode,
            inventory_count=int(inventory_count or 0),
        )
        for shop, owner_name, inventory_count in rows
    ]