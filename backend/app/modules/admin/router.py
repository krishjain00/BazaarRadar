import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import require_admin_user
from app.modules.admin.schemas import (
    AdminOverviewOut,
    AdminShopOut,
    ShopStatusUpdate,
)
from app.modules.admin.service import (
    get_admin_overview,
    list_admin_shops,
    update_shop_status,
)
from database.models.users import User


router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview", response_model=AdminOverviewOut)
def admin_overview_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_user),
):
    return get_admin_overview(db=db)

@router.get("/shops", response_model=list[AdminShopOut])
def admin_shops_endpoint(
    shop_status: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_user),
):
    return list_admin_shops(db=db, status_filter=shop_status)


@router.patch("/shops/{shop_id}/status")
def update_shop_status_endpoint(
    shop_id: uuid.UUID,
    payload: ShopStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_user),
):
    shop = update_shop_status(
        db=db,
        shop_id=shop_id,
        new_status=payload.status,
    )

    return {
        "id": shop.id,
        "name": shop.name,
        "status": shop.status,
    }