import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.inventory.schemas import InventoryUpsert, StockAdjustRequest
from database.models.catalogue import Product, ProductVariant
from database.models.inventory import Inventory, InventoryEvent
from database.models.shops import Shop, ShopMember


def get_shop_role(
    db: Session,
    shop_id: uuid.UUID,
    user_id: uuid.UUID,
) -> str:
    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shop not found",
        )

    member = db.scalar(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    )

    if member:
        return member.shop_role

    if shop.created_by_user_id == user_id:
        return "OWNER"

    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You do not have access to this shop",
    )


def upsert_inventory(
    db: Session, payload: InventoryUpsert, user_id: uuid.UUID
) -> Inventory:
    shop_role = get_shop_role(db, payload.shop_id, user_id)

    if shop_role not in ("OWNER", "MANAGER"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only shop owners and managers can manage inventory prices",
        )

    # Verify variant exists and belongs to this shop's own product
    variant = db.scalar(
        select(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            ProductVariant.id == payload.variant_id,
            Product.shop_id == payload.shop_id,
            Product.deleted_at.is_(None),
            ProductVariant.deleted_at.is_(None),
        )
    )
    if not variant:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Product variant not found for this shop",
        )

    # Keep catalogue variant price in sync with inventory selling price
    variant.price = payload.selling_price

    inv = db.scalar(
        select(Inventory).where(
            Inventory.shop_id == payload.shop_id,
            Inventory.variant_id == payload.variant_id,
        )
    )

    if not inv:
        inv = Inventory(
            shop_id=payload.shop_id,
            variant_id=payload.variant_id,
            stock_quantity=payload.stock_quantity,
            selling_price=payload.selling_price,
            purchase_price=payload.purchase_price,
            minimum_stock=payload.minimum_stock,
            minimum_order_quantity=payload.minimum_order_quantity,
            lead_time_days=payload.lead_time_days,
            is_public=payload.is_public,
            price_is_public=payload.price_is_public,
            stock_status_is_public=payload.stock_status_is_public,
            is_active=True,
        )
        db.add(inv)
        db.flush()

        event = InventoryEvent(
            inventory_id=inv.id,
            updated_by_user_id=user_id,
            event_type="STOCK_ADDED",
            quantity_change=payload.stock_quantity,
            previous_stock=0,
            new_stock=payload.stock_quantity,
            source="INITIAL_UPSERT",
            note=payload.note or "Initial stock entry",
        )
        db.add(event)
    else:
        prev_stock = float(inv.stock_quantity)
        new_stock = float(payload.stock_quantity)
        inv.stock_quantity = new_stock
        inv.selling_price = payload.selling_price
        inv.purchase_price = payload.purchase_price
        inv.minimum_stock = payload.minimum_stock
        inv.minimum_order_quantity = payload.minimum_order_quantity
        inv.lead_time_days = payload.lead_time_days
        inv.is_public = payload.is_public
        inv.price_is_public = payload.price_is_public
        inv.stock_status_is_public = payload.stock_status_is_public

        if prev_stock != new_stock:
            event = InventoryEvent(
                inventory_id=inv.id,
                updated_by_user_id=user_id,
                event_type="STOCK_CORRECTED",
                quantity_change=round(new_stock - prev_stock, 3),
                previous_stock=prev_stock,
                new_stock=new_stock,
                source="UPSERT",
                note=payload.note or "Stock updated via upsert",
            )
            db.add(event)

    db.commit()
    db.refresh(inv)
    return inv


def adjust_stock(
    db: Session,
    inventory_id: uuid.UUID,
    payload: StockAdjustRequest,
    user_id: uuid.UUID,
) -> Inventory:
    inv = db.get(Inventory, inventory_id)
    if not inv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Inventory item not found",
        )
    shop_role = get_shop_role(db, inv.shop_id, user_id)

    if shop_role == "STAFF" and payload.event_type not in (
        "STOCK_ADDED",
        "STOCK_REMOVED",
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Staff can only add or remove stock",
        )
    prev_stock = float(inv.stock_quantity)
    qty = float(payload.quantity)

    if payload.event_type in ("STOCK_ADDED", "CSV_IMPORT"):
        new_stock = prev_stock + qty
        delta = qty
    elif payload.event_type in ("STOCK_REMOVED", "SALE"):
        if qty > prev_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Insufficient stock quantity",
            )
        new_stock = prev_stock - qty
        delta = -qty
    else:  # STOCK_CORRECTED
        new_stock = qty
        delta = round(new_stock - prev_stock, 3)

    inv.stock_quantity = new_stock
    event = InventoryEvent(
        inventory_id=inv.id,
        updated_by_user_id=user_id,
        event_type=payload.event_type,
        quantity_change=delta,
        previous_stock=prev_stock,
        new_stock=new_stock,
        source=payload.source,
        note=payload.note,
    )
    db.add(event)
    db.commit()
    db.refresh(inv)
    return inv


def list_shop_inventory(
    db: Session,
    shop_id: uuid.UUID,
    user_id: uuid.UUID,
) -> tuple[list[Inventory], bool]:
    shop_role = get_shop_role(db, shop_id, user_id)

    stmt = (
        select(Inventory)
        .join(ProductVariant, ProductVariant.id == Inventory.variant_id)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            Inventory.shop_id == shop_id,
            Inventory.is_active.is_(True),
            Product.deleted_at.is_(None),
            ProductVariant.deleted_at.is_(None),
        )
        .order_by(Inventory.updated_at.desc())
    )

    inventory_items = list(db.scalars(stmt).all())
    can_view_purchase_price = shop_role in ("OWNER", "MANAGER")

    return inventory_items, can_view_purchase_price