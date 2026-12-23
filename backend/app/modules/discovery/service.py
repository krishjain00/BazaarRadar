import uuid

from geoalchemy2 import Geography
from sqlalchemy import String, cast, func, select, type_coerce
from sqlalchemy.orm import Session

from app.modules.discovery.schemas import NearbyProductOffer
from database.models.catalogue import (
    Product,
    ProductImage,
    ProductVariant,
    ShopCategory,
)
from database.models.inventory import Inventory
from database.models.shops import Shop


def search_nearby_products(
    db: Session,
    lat: float,
    lng: float,
    radius_km: float = 5.0,
    q: str | None = None,
    in_stock_only: bool = True,
    business_type: str | None = None,
) -> list[NearbyProductOffer]:
    geog_type = Geography(geometry_type="POINT", srid=4326)

    user_point = func.ST_SetSRID(func.ST_MakePoint(lng, lat), 4326)
    user_geog = type_coerce(user_point, geog_type)
    shop_geog = type_coerce(Shop.location, geog_type)

    radius_meters = radius_km * 1000.0
    distance_expr = func.ST_Distance(shop_geog, user_geog).label("distance_meters")

    stmt = (
        select(
            Shop,
            Product,
            ProductVariant,
            ShopCategory.name.label("category_name"),
            Inventory,
            distance_expr,
        )
        .join(Product, Product.shop_id == Shop.id)
        .join(ProductVariant, ProductVariant.product_id == Product.id)
        .outerjoin(
            ShopCategory,
            (ShopCategory.id == Product.category_id)
            & (ShopCategory.deleted_at.is_(None)),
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
            Product.is_active.is_(True),
            Product.deleted_at.is_(None),
            ProductVariant.is_active.is_(True),
            ProductVariant.deleted_at.is_(None),
            func.ST_DWithin(shop_geog, user_geog, radius_meters),
        )
    )

    if business_type and business_type.strip():
        stmt = stmt.where(Shop.business_type == business_type.strip().lower())

    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Product.name).like(pattern)
            | func.lower(func.coalesce(Product.brand, "")).like(pattern)
            | func.lower(func.coalesce(Product.description, "")).like(pattern)
            | func.lower(func.coalesce(ShopCategory.name, "")).like(pattern)
            | func.lower(ProductVariant.variant_label).like(pattern)
            | func.lower(cast(ProductVariant.attributes, String)).like(pattern)
        )

    if in_stock_only:
        stmt = stmt.where(
            (Inventory.id.is_(None)) | (Inventory.stock_quantity > 0)
        )

    stmt = stmt.order_by(
        distance_expr.asc(),
        Inventory.selling_price.asc().nullslast(),
        ProductVariant.price.asc(),
    )

    rows = db.execute(stmt).all()
    if not rows:
        return []

    # Bulk fetch primary images to avoid N+1 queries
    product_ids: list[uuid.UUID] = list({prod.id for _, prod, _, _, _, _ in rows})
    img_rows = db.execute(
        select(ProductImage)
        .where(ProductImage.product_id.in_(product_ids))
        .order_by(
            ProductImage.is_primary.desc(),
            ProductImage.display_order.asc(),
            ProductImage.created_at.asc(),
        )
    ).scalars().all()

    primary_image_map: dict[uuid.UUID, str] = {}
    for img in img_rows:
        if img.product_id not in primary_image_map:
            primary_image_map[img.product_id] = img.image_url

    offers: list[NearbyProductOffer] = []

    for shop, prod, var, category_name, inv, dist in rows:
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
                business_type=shop.business_type,
                city=shop.city,
                phone=shop.phone,
                whatsapp_number=shop.whatsapp_number,
                distance_meters=round(float(dist or 0.0), 2),
                product_id=prod.id,
                product_name=prod.name,
                brand=prod.brand,
                category_name=category_name,
                primary_image_url=primary_image_map.get(prod.id),
                variant_id=var.id,
                variant_label=var.variant_label,
                variant_name=var.variant_label,
                attributes=var.attributes or {},
                inventory_id=inv.id if inv else None,
                stock_quantity=stock_qty if show_stock else None,
                in_stock=(stock_qty > 0) if show_stock else None,
                selling_price=float(inv.selling_price) if show_price else None,
                mrp=float(var.mrp) if (show_price and var.mrp is not None) else None,
            )
        )

    return offers