import uuid

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.enquiries.schemas import (
    EnquiryCreate,
    EnquiryOut,
    EnquiryStatusUpdate,
)
from app.modules.inventory.service import get_shop_role
from database.models.enquiries import Enquiry
from database.models.shops import Shop


def to_enquiry_out(enquiry: Enquiry) -> EnquiryOut:
    return EnquiryOut(
        id=enquiry.id,
        shop_id=enquiry.shop_id,
        variant_id=enquiry.variant_id,
        customer_name=enquiry.guest_name,
        customer_phone=enquiry.guest_phone,
        message=enquiry.message,
        status=enquiry.status,
        created_at=enquiry.created_at,
    )


def create_enquiry(
    db: Session,
    payload: EnquiryCreate,
) -> EnquiryOut:

    shop = db.get(Shop, payload.shop_id)

    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shop not found",
        )

    enquiry = Enquiry(
        shop_id=payload.shop_id,
        variant_id=payload.variant_id,
        guest_name=payload.customer_name.strip(),
        guest_phone=payload.customer_phone.strip(),
        message=payload.message.strip(),
        status="NEW",
    )

    try:
        db.add(enquiry)
        db.commit()
        db.refresh(enquiry)
    except Exception:
        db.rollback()
        raise

    return to_enquiry_out(enquiry)


def list_enquiries(
    db: Session,
    shop_id: uuid.UUID,
    user_id: uuid.UUID,
) -> list[EnquiryOut]:

    get_shop_role(db, shop_id, user_id)

    stmt = (
        select(Enquiry)
        .where(Enquiry.shop_id == shop_id)
        .order_by(Enquiry.created_at.desc())
    )

    enquiries = list(db.scalars(stmt).all())

    return [to_enquiry_out(item) for item in enquiries]


def update_enquiry_status(
    db: Session,
    enquiry_id: uuid.UUID,
    payload: EnquiryStatusUpdate,
    user_id: uuid.UUID,
) -> EnquiryOut:

    enquiry = db.get(Enquiry, enquiry_id)

    if not enquiry:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    get_shop_role(db, enquiry.shop_id, user_id)

    enquiry.status = payload.status

    try:
        db.commit()
        db.refresh(enquiry)
    except Exception:
        db.rollback()
        raise

    return to_enquiry_out(enquiry)