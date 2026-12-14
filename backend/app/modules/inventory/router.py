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
    list_shop_inventory,
    upsert_inventory,
)

router = APIRouter(prefix="/inventory", tags=["Inventory"])


@router.post("", response_model=InventoryResponse, status_code=status.HTTP_201_CREATED)
def upsert_inventory_endpoint(
    payload: InventoryUpsert,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return upsert_inventory(db=db, payload=payload, user_id=current_user.id)


@router.post("/{inventory_id}/adjust", response_model=InventoryResponse)
def adjust_stock_endpoint(
    inventory_id: uuid.UUID,
    payload: StockAdjustRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return adjust_stock(
        db=db,
        inventory_id=inventory_id,
        payload=payload,
        user_id=current_user.id,
    )


@router.get("/shop/{shop_id}", response_model=list[InventoryResponse])
def get_shop_inventory_endpoint(
    shop_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    return list_shop_inventory(db=db, shop_id=shop_id)