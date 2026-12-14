import uuid
from datetime import datetime
from pydantic import BaseModel, Field


class EnquiryCreate(BaseModel):
    shop_id: uuid.UUID
    variant_id: uuid.UUID | None = None
    customer_name: str = Field(min_length=1, max_length=120)
    customer_phone: str | None = Field(default=None, max_length=30)
    message: str = Field(min_length=1, max_length=1000)


class EnquiryStatusUpdate(BaseModel):
    status: str = Field(pattern="^(OPEN|RESOLVED|CLOSED)$")
    reply_note: str | None = Field(default=None, max_length=500)


class EnquiryOut(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    variant_id: uuid.UUID | None
    customer_name: str
    customer_phone: str | None
    message: str
    status: str
    reply_note: str | None = None
    created_at: datetime