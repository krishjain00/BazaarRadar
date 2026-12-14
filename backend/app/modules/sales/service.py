import uuid
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.sales.schemas import SaleCreate, SaleItemOut, SaleOut
from database.models.inventory import Inventory, InventoryEvent
from database.models.shops import Shop
from database.models.users import User


def create_sale(
    db: Session,
    payload: SaleCreate,
    current_user: User,
) -> SaleOut:
    shop = db.get(Shop, payload.shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shop not found",
        )

    sale_items_out: list[SaleItemOut] = []
    total_amount = 0.0

    for item in payload.items:
        inv = db.get(Inventory, item.inventory_id)
        if not inv or inv.shop_id != payload.shop_id:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Inventory item {item.inventory_id} not found for this shop",
            )

        prev_stock = float(inv.stock_quantity)
        qty = float(item.quantity)
        if qty > prev_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for inventory {inv.id} (available: {prev_stock})",
            )

        new_stock = round(prev_stock - qty, 3)
        unit_price = (
            float(item.unit_price)
            if item.unit_price is not None
            else float(inv.selling_price or 0.0)
        )
        line_total = round(qty * unit_price, 2)
        total_amount = round(total_amount + line_total, 2)

        inv.stock_quantity = new_stock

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
        db.add(event)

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

    return SaleOut(
        sale_id=uuid.uuid4(),
        shop_id=payload.shop_id,
        created_at=datetime.now(timezone.utc),
        payment_method=payload.payment_method,
        total_amount=total_amount,
        items=sale_items_out,
    )