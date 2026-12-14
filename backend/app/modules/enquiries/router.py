import uuid
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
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

router = APIRouter(prefix="/enquiries", tags=["Enquiries"])


@router.post("", response_model=EnquiryOut)
def create_enquiry_endpoint(
    payload: EnquiryCreate,
    db: Session = Depends(get_db),
):
    return create_enquiry(db=db, payload=payload)


@router.get("", response_model=list[EnquiryOut])
def list_enquiries_endpoint(
    shop_id: uuid.UUID | None = Query(default=None),
):
    return list_enquiries(shop_id=shop_id)


@router.patch("/{enquiry_id}/status", response_model=EnquiryOut)
def update_enquiry_status_endpoint(
    enquiry_id: uuid.UUID,
    payload: EnquiryStatusUpdate,
):
    return update_enquiry_status(enquiry_id=enquiry_id, payload=payload)