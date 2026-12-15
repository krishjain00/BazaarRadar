
import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.inventory.schemas import (
    InventoryResponse,
    InventoryUpsert,
    StockAdjustRequest,
)
from app.modules.inventory.service import (
    adjust_stock,
    get_shop_role,
    list_shop_inventory,
    upsert_inventory,
)

router = APIRouter(prefix="/inventory", tags=["Inventory"])


def _inventory_response(
    item,
    can_view_purchase_price: bool,
) -> InventoryResponse:
    response = InventoryResponse.model_validate(item)

    if not can_view_purchase_price:
        response = response.model_copy(
            update={"purchase_price": None}
        )

    return response


@router.post(
    "",
    response_model=InventoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def upsert_inventory_endpoint(
    payload: InventoryUpsert,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    inventory = upsert_inventory(
        db=db,
        payload=payload,
        user_id=current_user.id,
    )

    shop_role = get_shop_role(
        db,
        inventory.shop_id,
        current_user.id,
    )

    return _inventory_response(
        inventory,
        can_view_purchase_price=shop_role in ("OWNER", "MANAGER"),
    )


@router.post(
    "/{inventory_id}/adjust",
    response_model=InventoryResponse,
)
def adjust_stock_endpoint(
    inventory_id: uuid.UUID,
    payload: StockAdjustRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    inventory = adjust_stock(
        db=db,
        inventory_id=inventory_id,
        payload=payload,
        user_id=current_user.id,
    )

    shop_role = get_shop_role(
        db,
        inventory.shop_id,
        current_user.id,
    )

    return _inventory_response(
        inventory,
        can_view_purchase_price=shop_role in ("OWNER", "MANAGER"),
    )


@router.get(
    "/shop/{shop_id}",
    response_model=list[InventoryResponse],
)
def get_shop_inventory_endpoint(
    shop_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    items, can_view_purchase_price = list_shop_inventory(
        db=db,
        shop_id=shop_id,
        user_id=current_user.id,
    )

    return [
        _inventory_response(item, can_view_purchase_price)
        for item in items
    ]
