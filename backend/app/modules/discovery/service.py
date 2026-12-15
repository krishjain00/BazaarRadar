from geoalchemy2 import Geography
from sqlalchemy import func, select, type_coerce
from sqlalchemy.orm import Session

from app.modules.discovery.schemas import NearbyProductOffer
from database.models.catalogue import Product, ProductVariant, ShopProductListing
from database.models.inventory import Inventory
from database.models.shops import Shop


def search_nearby_products(
    db: Session,
    lat: float,
    lng: float,
    radius_km: float = 5.0,
    q: str | None = None,
    in_stock_only: bool = True,
) -> list[NearbyProductOffer]:

    geog_type = Geography(geometry_type="POINT", srid=4326)

    user_point = func.ST_SetSRID(func.ST_MakePoint(lng, lat), 4326)
    user_geog = type_coerce(user_point, geog_type)
    shop_geog = type_coerce(Shop.location, geog_type)

    radius_meters = radius_km * 1000.0

    distance_expr = func.ST_Distance(
        shop_geog, user_geog
    ).label("distance_meters")

    stmt = (
        select(
            Shop,
            Product,
            ProductVariant,
            ShopProductListing,
            Inventory,
            distance_expr,
        )
        .join(
            ShopProductListing,
            ShopProductListing.shop_id == Shop.id,
        )
        .join(
            ProductVariant,
            ProductVariant.id == ShopProductListing.variant_id,
        )
        .join(
            Product,
            Product.id == ProductVariant.product_id,
        )
        .outerjoin(
            Inventory,
            (Inventory.shop_id == Shop.id)
            & (Inventory.variant_id == ProductVariant.id)
            & (Inventory.is_active.is_(True))
            & (Inventory.is_public.is_(True)),
        )
        .where(
            Shop.status == "ACTIVE",
            Shop.show_products.is_(True),
            ShopProductListing.is_public.is_(True),
            Product.is_active.is_(True),
            ProductVariant.is_active.is_(True),
            func.ST_DWithin(
                shop_geog, user_geog, radius_meters
            ),
        )
    )

    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Product.normalized_name).like(pattern)
            | func.lower(func.coalesce(Product.brand, "")).like(pattern)
            | func.lower(ProductVariant.variant_name).like(pattern)
        )

    if in_stock_only:
        stmt = stmt.where(
            (Inventory.id.is_(None))
            | (Inventory.stock_quantity > 0)
        )

    stmt = stmt.order_by(
        distance_expr.asc(),
        Inventory.selling_price.asc().nullslast(),
    )

    rows = db.execute(stmt).all()

    offers: list[NearbyProductOffer] = []

    for shop, prod, var, listing, inv, dist in rows:

        show_price = (
            inv is not None
            and shop.show_prices
            and inv.price_is_public
        )

        show_stock = (
            inv is not None
            and shop.show_stock_status
            and inv.stock_status_is_public
        )

        stock_qty = float(inv.stock_quantity) if inv else None

        offers.append(
            NearbyProductOffer(
                shop_id=shop.id,
                shop_name=shop.name,
                city=shop.city,
                phone=shop.phone,
                whatsapp_number=shop.whatsapp_number,
                distance_meters=round(float(dist or 0.0), 2),
                product_id=prod.id,
                product_name=prod.name,
                brand=prod.brand,
                base_unit=prod.base_unit,
                variant_id=var.id,
                variant_name=var.variant_name,
                inventory_id=inv.id if inv else None,
                stock_quantity=stock_qty if show_stock else None,
                in_stock=(stock_qty > 0) if show_stock else None,
                selling_price=float(inv.selling_price) if show_price else None,
            )
        )

    return offers