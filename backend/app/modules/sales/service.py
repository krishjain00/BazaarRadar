import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.sales.schemas import SaleCreate, SaleItemOut, SaleOut
from app.modules.inventory.service import get_shop_role
from database.models.inventory import Inventory, InventoryEvent
from database.models.sales import SalesRecord
from database.models.users import User


def create_sale(
    db: Session,
    payload: SaleCreate,
    current_user: User,
) -> SaleOut:

    # 1. Verify shop membership and role
    shop_role = get_shop_role(
        db,
        payload.shop_id,
        current_user.id,
    )

    if shop_role not in ("OWNER", "MANAGER", "STAFF"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not allowed to record sales",
        )

    # 2. Prevent duplicate inventory IDs in one request
    inventory_ids = [item.inventory_id for item in payload.items]

    if len(inventory_ids) != len(set(inventory_ids)):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Duplicate inventory items are not allowed",
        )

    # 3. Fetch and lock inventory rows
    stmt = (
        select(Inventory)
        .where(
            Inventory.id.in_(inventory_ids),
            Inventory.shop_id == payload.shop_id,
            Inventory.is_active.is_(True),
        )
        .with_for_update()
    )

    inventory_items = list(db.scalars(stmt).all())
    inventory_map = {inv.id: inv for inv in inventory_items}

    if len(inventory_map) != len(inventory_ids):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="One or more inventory items were not found for this shop",
        )

    # 4. Validate all items before changing stock
    prepared_items = []

    for item in payload.items:
        inv = inventory_map[item.inventory_id]

        prev_stock = float(inv.stock_quantity)
        qty = float(item.quantity)

        if qty > prev_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for inventory {inv.id}",
            )

        unit_price = (
            float(item.unit_price)
            if item.unit_price is not None
            else float(inv.selling_price)
        )

        new_stock = round(prev_stock - qty, 3)
        line_total = round(qty * unit_price, 2)

        prepared_items.append(
            (inv, qty, unit_price, prev_stock, new_stock, line_total)
        )

    # 5. Create sale records and inventory events
    sale_items_out = []
    total_amount = 0.0

    try:
        for inv, qty, unit_price, prev_stock, new_stock, line_total in prepared_items:

            inv.stock_quantity = new_stock

            sale_record = SalesRecord(
                shop_id=payload.shop_id,
                variant_id=inv.variant_id,
                quantity_sold=qty,
                unit_selling_price=unit_price,
                source="MANUAL",
            )

            event = InventoryEvent(
                inventory_id=inv.id,
                updated_by_user_id=current_user.id,
                event_type="SALE",
                quantity_change=round(-qty, 3),
                previous_stock=prev_stock,
                new_stock=new_stock,
                source="SALES_API",
                note=payload.note or f"Sale via {payload.payment_method}",
            )

            db.add(sale_record)
            db.add(event)

            total_amount = round(total_amount + line_total, 2)

            sale_items_out.append(
                SaleItemOut(
                    inventory_id=inv.id,
                    variant_id=inv.variant_id,
                    quantity=qty,
                    unit_price=unit_price,
                    line_total=line_total,
                    remaining_stock=new_stock,
                )
            )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return SaleOut(
        sale_id=uuid.uuid4(),
        shop_id=payload.shop_id,
        created_at=datetime.now(timezone.utc),
        payment_method=payload.payment_method,
        total_amount=total_amount,
        items=sale_items_out,
    )