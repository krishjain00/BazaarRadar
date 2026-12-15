import uuid
from datetime import datetime

from pydantic import BaseModel, Field


class EnquiryCreate(BaseModel):
    shop_id: uuid.UUID
    variant_id: uuid.UUID | None = None
    customer_name: str = Field(min_length=1, max_length=100)
    customer_phone: str = Field(min_length=7, max_length=15)
    message: str = Field(min_length=1, max_length=1000)


class EnquiryStatusUpdate(BaseModel):
    status: str = Field(pattern="^(NEW|CONTACTED|CLOSED)$")


class EnquiryOut(BaseModel):
    id: uuid.UUID
    shop_id: uuid.UUID
    variant_id: uuid.UUID | None
    customer_name: str | None
    customer_phone: str | None
    message: str
    status: str
    created_at: datetime