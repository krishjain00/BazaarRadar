import uuid
from datetime import datetime, timezone
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.modules.enquiries.schemas import (
    EnquiryCreate,
    EnquiryOut,
    EnquiryStatusUpdate,
)
from database.models.shops import Shop

_ENQUIRIES_STORE: dict[uuid.UUID, EnquiryOut] = {}


def create_enquiry(db: Session, payload: EnquiryCreate) -> EnquiryOut:
    shop = db.get(Shop, payload.shop_id)
    if not shop:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Shop not found",
        )

    enquiry = EnquiryOut(
        id=uuid.uuid4(),
        shop_id=payload.shop_id,
        variant_id=payload.variant_id,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone,
        message=payload.message.strip(),
        status="OPEN",
        reply_note=None,
        created_at=datetime.now(timezone.utc),
    )
    _ENQUIRIES_STORE[enquiry.id] = enquiry
    return enquiry


def list_enquiries(shop_id: uuid.UUID | None = None) -> list[EnquiryOut]:
    items = list(_ENQUIRIES_STORE.values())
    if shop_id is not None:
        items = [item for item in items if item.shop_id == shop_id]
    items.sort(key=lambda x: x.created_at, reverse=True)
    return items


def update_enquiry_status(
    enquiry_id: uuid.UUID,
    payload: EnquiryStatusUpdate,
) -> EnquiryOut:
    existing = _ENQUIRIES_STORE.get(enquiry_id)
    if not existing:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Enquiry not found",
        )

    updated = existing.model_copy(
        update={
            "status": payload.status,
            "reply_note": payload.reply_note if payload.reply_note is not None else existing.reply_note,
        }
    )
    _ENQUIRIES_STORE[enquiry_id] = updated
    return updated