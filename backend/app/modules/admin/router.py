import uuid

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.permissions import require_admin_user
from app.modules.admin.schemas import AdminOverviewOut, ShopStatusUpdate
from app.modules.admin.service import get_admin_overview, update_shop_status
from database.models.users import User


router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/overview", response_model=AdminOverviewOut)
def admin_overview_endpoint(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_user),
):
    return get_admin_overview(db=db)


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