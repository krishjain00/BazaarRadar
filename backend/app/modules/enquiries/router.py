import uuid

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.enquiries.schemas import (
    EnquiryCreate,
    EnquiryOut,
    EnquiryStatusUpdate,
)
from app.modules.enquiries.service import (
    create_enquiry,
    list_enquiries,
    update_enquiry_status,
)
from database.models.users import User

router = APIRouter(prefix="/enquiries", tags=["Enquiries"])


@router.post("", response_model=EnquiryOut, status_code=201)
def create_enquiry_endpoint(
    payload: EnquiryCreate,
    db: Session = Depends(get_db),
):
    return create_enquiry(db=db, payload=payload)


@router.get("", response_model=list[EnquiryOut])
def list_enquiries_endpoint(
    shop_id: uuid.UUID = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return list_enquiries(
        db=db,
        shop_id=shop_id,
        user_id=current_user.id,
    )


@router.patch("/{enquiry_id}/status", response_model=EnquiryOut)
def update_enquiry_status_endpoint(
    enquiry_id: uuid.UUID,
    payload: EnquiryStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return update_enquiry_status(
        db=db,
        enquiry_id=enquiry_id,
        payload=payload,
        user_id=current_user.id,
    )