import uuid
from geoalchemy2 import Geography
from geoalchemy2.functions import ST_DWithin, ST_Distance
from sqlalchemy import cast, func, select
from sqlalchemy.orm import Session

from database.models.shops import Shop, ShopMember
from app.modules.shops.schemas import ShopCreate


def _point_geography(latitude: float, longitude: float):
    # PostGIS POINT takes (longitude, latitude)
    return cast(
        func.ST_SetSRID(func.ST_MakePoint(longitude, latitude), 4326),
        Geography(geometry_type="POINT", srid=4326),
    )


def create_shop(db: Session, payload: ShopCreate, user_id: uuid.UUID) -> Shop:
    shop = Shop(
        created_by_user_id=user_id,
        name=payload.name,
        description=payload.description,
        phone=payload.phone,
        whatsapp_number=payload.whatsapp_number,
        address_line=payload.address_line,
        city=payload.city,
        state=payload.state,
        postal_code=payload.postal_code,
        location=_point_geography(payload.latitude, payload.longitude),
        status="ACTIVE",  # Hackathon demo ke liye turant search mein aane ke liye; chaho to "PENDING" rakho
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


def get_nearby_shops(
    db: Session,
    latitude: float,
    longitude: float,
    radius_km: float = 5.0,
    city: str | None = None,
) -> list[tuple[Shop, float]]:
    origin = _point_geography(latitude, longitude)
    radius_meters = radius_km * 1000.0
    distance_expr = ST_Distance(Shop.location, origin).label("distance_meters")

    stmt = (
        select(Shop, distance_expr)
        .where(
            Shop.status != "SUSPENDED",
            ST_DWithin(Shop.location, origin, radius_meters),
        )
    )
    if city:
        stmt = stmt.where(func.lower(Shop.city) == city.strip().lower())

    stmt = stmt.order_by(distance_expr.asc())
    rows = db.execute(stmt).all()
    return [(row[0], float(row[1])) for row in rows]