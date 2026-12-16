import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.sales.schemas import SaleCreate, SaleOut, SaleRecordOut
from app.modules.sales.service import create_sale, list_shop_sales
from database.models.users import User

router = APIRouter(prefix="/sales", tags=["Sales"])


@router.get("", response_model=list[SaleRecordOut])
def list_sales_endpoint(
    shop_id: uuid.UUID = Query(...),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_shop_sales(
        db=db,
        shop_id=shop_id,
        current_user=current_user,
        limit=limit,
    )


@router.post("", response_model=SaleOut)
def create_sale_endpoint(
    payload: SaleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_sale(db=db, payload=payload, current_user=current_user)