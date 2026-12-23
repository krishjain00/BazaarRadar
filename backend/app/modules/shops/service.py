import uuid

from fastapi import HTTPException
from geoalchemy2 import Geography
from geoalchemy2.functions import ST_DWithin, ST_Distance
from sqlalchemy import cast, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from database.models.shops import Shop, ShopMember
from database.models.users import User

from app.modules.shops.schemas import ShopCreate, ShopMemberAddRequest, ShopUpdate


def _point_geography(latitude: float, longitude: float):
    # PostGIS POINT takes (longitude, latitude)
    return cast(
        func.ST_SetSRID(
            func.ST_MakePoint(longitude, latitude),
            4326,
        ),
        Geography(geometry_type="POINT", srid=4326),
    )


def create_shop(
    db: Session,
    payload: ShopCreate,
    user_id: uuid.UUID,
) -> Shop:
    try:
        shop = Shop(
            created_by_user_id=user_id,
            name=payload.name,
            business_type=payload.business_type,
            description=payload.description,
            phone=payload.phone,
            whatsapp_number=payload.whatsapp_number,
            address_line=payload.address_line,
            city=payload.city,
            state=payload.state,
            postal_code=payload.postal_code,
            location=_point_geography(
                payload.latitude,
                payload.longitude,
            ),
            status="ACTIVE",
            participation_mode=payload.participation_mode,
            show_products=payload.show_products,
            show_prices=payload.show_prices,
            show_stock_status=payload.show_stock_status,
        )

        db.add(shop)
        db.flush()

        owner_member = ShopMember(
            shop_id=shop.id,
            user_id=user_id,
            shop_role="OWNER",
        )

        db.add(owner_member)
        db.commit()
        db.refresh(shop)

        return shop

    except Exception:
        db.rollback()
        raise


def get_nearby_shops(
    db: Session,
    latitude: float,
    longitude: float,
    radius_km: float = 5.0,
    city: str | None = None,
    business_type :str|None = None,
) -> list[tuple[Shop, float]]:

    origin = _point_geography(latitude, longitude)
    radius_meters = radius_km * 1000.0

    distance_expr = ST_Distance(
        Shop.location,
        origin,
    ).label("distance_meters")

    stmt = (
        select(Shop, distance_expr)
        .where(
            Shop.status == "ACTIVE",
            ST_DWithin(
                Shop.location,
                origin,
                radius_meters,
            ),
        )
    )

    if city:
        stmt = stmt.where(
            func.lower(Shop.city) == city.strip().lower()
        )
    if business_type and business_type.strip():
        stmt = stmt.where(
            func.lower(Shop.business_type) == business_type.strip().lower()
        )
    stmt = stmt.order_by(distance_expr.asc())

    rows = db.execute(stmt).all()

    return [
        (row[0], float(row[1]))
        for row in rows
    ]


def add_shop_member(
    db: Session,
    shop_id: uuid.UUID,
    payload: ShopMemberAddRequest,
    current_user_id: uuid.UUID,
) -> ShopMember:

    try:
        shop = db.get(Shop, shop_id)

        if not shop:
            raise HTTPException(
                status_code=404,
                detail="Shop not found",
            )

        owner = db.scalar(
            select(ShopMember).where(
                ShopMember.shop_id == shop_id,
                ShopMember.user_id == current_user_id,
                ShopMember.shop_role == "OWNER",
            )
        )

        if not owner:
            raise HTTPException(
                status_code=403,
                detail="Only shop owner can add members",
            )

        email = str(payload.email).strip().lower()

        user = db.scalar(
            select(User).where(
                func.lower(User.email) == email
            )
        )

        if not user:
            raise HTTPException(
                status_code=404,
                detail="User is not registered",
            )

        if user.account_status != "ACTIVE":
            raise HTTPException(
                status_code=400,
                detail="User account is not active",
            )

        existing = db.scalar(
            select(ShopMember).where(
                ShopMember.shop_id == shop_id,
                ShopMember.user_id == user.id,
            )
        )

        if existing:
            raise HTTPException(
                status_code=409,
                detail="User is already a shop member",
            )

        member = ShopMember(
            shop_id=shop_id,
            user_id=user.id,
            shop_role=payload.shop_role,
        )

        db.add(member)
        db.commit()
        db.refresh(member)

        return member

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="User is already a shop member",
        )

    except Exception:
        db.rollback()
        raise
    
def get_user_shops(
    db: Session,
    user_id: uuid.UUID,
) -> list[tuple[Shop, ShopMember]]:
    stmt = (
        select(Shop, ShopMember)
        .join(ShopMember, ShopMember.shop_id == Shop.id)
        .where(ShopMember.user_id == user_id)
        .order_by(ShopMember.joined_at.desc())
    )

    rows = db.execute(stmt).all()
    return [(row[0], row[1]) for row in rows]

_NON_NULLABLE_SHOP_FIELDS = {
    "name",
    "business_type",
    "phone",
    "address_line",
    "city",
    "state",
    "participation_mode",
    "show_products",
    "show_stock_status",
    "show_prices",
}


def update_shop(
    db: Session,
    shop_id: uuid.UUID,
    payload: ShopUpdate,
    current_user_id: uuid.UUID,
) -> Shop:
    try:
        shop = db.get(Shop, shop_id)
        if not shop:
            raise HTTPException(
                status_code=404,
                detail="Shop not found",
            )

        member = db.scalar(
            select(ShopMember).where(
                ShopMember.shop_id == shop_id,
                ShopMember.user_id == current_user_id,
                ShopMember.shop_role.in_(("OWNER", "MANAGER")),
            )
        )
        if not member:
            raise HTTPException(
                status_code=403,
                detail="Only shop owners and managers can update shop settings",
            )

        updates = payload.model_dump(exclude_unset=True)
        for field, value in updates.items():
            if value is None and field in _NON_NULLABLE_SHOP_FIELDS:
                continue
            setattr(shop, field, value)

        db.commit()
        db.refresh(shop)
        return shop

    except Exception:
        db.rollback()
        raise