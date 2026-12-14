from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.sales.schemas import SaleCreate, SaleOut
from app.modules.sales.service import create_sale
from database.models.users import User

router = APIRouter(prefix="/sales", tags=["Sales"])


@router.post("", response_model=SaleOut)
def create_sale_endpoint(
    payload: SaleCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return create_sale(db=db, payload=payload, current_user=current_user)