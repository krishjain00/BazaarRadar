from datetime import datetime, timezone
from decimal import Decimal
import re
import uuid

from fastapi import HTTPException, UploadFile, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.storage import delete_uploaded_image, save_product_image
from app.modules.catalogue.schemas import (
    BusinessTypeItem,
    ProductCreate,
    ProductImageResponse,
    ProductResponse,
    ProductUpdate,
    ProductVariantCreate,
    ProductVariantResponse,
    ProductVariantUpdate,
    ShopCategoryCreate,
    ShopCategoryResponse,
    ShopCategoryUpdate,
)
from database.models.catalogue import (
    Product,
    ProductImage,
    ProductVariant,
    ShopCategory,
)
from database.models.inventory import Inventory
from database.models.shops import Shop, ShopMember


BUSINESS_TYPES: list[BusinessTypeItem] = [
    BusinessTypeItem(slug="clothing", label="Clothing & Fashion"),
    BusinessTypeItem(slug="groceries", label="Groceries & Kirana"),
    BusinessTypeItem(slug="electronics", label="Electronics & Mobiles"),
    BusinessTypeItem(slug="footwear", label="Footwear"),
    BusinessTypeItem(slug="bakery", label="Bakery & Sweets"),
    BusinessTypeItem(slug="pharmacy", label="Pharmacy & Wellness"),
    BusinessTypeItem(slug="home_decor", label="Home & Kitchen"),
    BusinessTypeItem(slug="stationery", label="Books & Stationery"),
    BusinessTypeItem(slug="general", label="General Store"),
]


def list_business_types() -> list[BusinessTypeItem]:
    return BUSINESS_TYPES


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")
    return slug or "item"


def _unique_category_slug(db: Session, shop_id: uuid.UUID, name: str, exclude_id: uuid.UUID | None = None) -> str:
    base = _slugify(name)[:120]
    candidate = base
    counter = 2
    while True:
        stmt = select(ShopCategory.id).where(
            ShopCategory.shop_id == shop_id,
            ShopCategory.slug == candidate,
        )
        if exclude_id:
            stmt = stmt.where(ShopCategory.id != exclude_id)
        if db.execute(stmt).scalar_one_or_none() is None:
            return candidate
        candidate = f"{base}-{counter}"
        counter += 1


def _unique_product_slug(db: Session, shop_id: uuid.UUID, name: str, exclude_id: uuid.UUID | None = None) -> str:
    base = _slugify(name)[:200]
    candidate = base
    counter = 2
    while True:
        stmt = select(Product.id).where(
            Product.shop_id == shop_id,
            Product.slug == candidate,
        )
        if exclude_id:
            stmt = stmt.where(Product.id != exclude_id)
        if db.execute(stmt).scalar_one_or_none() is None:
            return candidate
        candidate = f"{base}-{counter}"
        counter += 1


def verify_shop_member(db: Session, shop_id: uuid.UUID, user_id: uuid.UUID) -> Shop:
    shop = db.get(Shop, shop_id)
    if not shop:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shop not found")

    member = db.execute(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    ).scalar_one_or_none()

    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to manage this shop",
        )
    return shop


# ==================== SHOP CATEGORIES ====================

def create_shop_category(
    db: Session,
    shop_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ShopCategoryCreate,
) -> ShopCategoryResponse:
    verify_shop_member(db, shop_id, user_id)

    category = ShopCategory(
        shop_id=shop_id,
        name=payload.name.strip(),
        slug=_unique_category_slug(db, shop_id, payload.name),
        description=payload.description,
        display_order=payload.display_order,
        is_active=True,
    )
    db.add(category)
    db.commit()
    db.refresh(category)

    return ShopCategoryResponse(
        id=category.id,
        shop_id=category.shop_id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        display_order=category.display_order,
        is_active=category.is_active,
        product_count=0,
        created_at=category.created_at,
    )


def list_shop_categories(
    db: Session,
    shop_id: uuid.UUID,
    include_inactive: bool = False,
) -> list[ShopCategoryResponse]:
    stmt = (
        select(
            ShopCategory,
            func.count(Product.id).label("product_count"),
        )
        .outerjoin(
            Product,
            (Product.category_id == ShopCategory.id) & (Product.deleted_at.is_(None)),
        )
        .where(
            ShopCategory.shop_id == shop_id,
            ShopCategory.deleted_at.is_(None),
        )
        .group_by(ShopCategory.id)
        .order_by(ShopCategory.display_order.asc(), ShopCategory.name.asc())
    )
    if not include_inactive:
        stmt = stmt.where(ShopCategory.is_active.is_(True))

    rows = db.execute(stmt).all()
    return [
        ShopCategoryResponse(
            id=cat.id,
            shop_id=cat.shop_id,
            name=cat.name,
            slug=cat.slug,
            description=cat.description,
            display_order=cat.display_order,
            is_active=cat.is_active,
            product_count=count or 0,
            created_at=cat.created_at,
        )
        for cat, count in rows
    ]


def update_shop_category(
    db: Session,
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ShopCategoryUpdate,
) -> ShopCategoryResponse:
    verify_shop_member(db, shop_id, user_id)

    category = db.execute(
        select(ShopCategory).where(
            ShopCategory.id == category_id,
            ShopCategory.shop_id == shop_id,
            ShopCategory.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    if payload.name is not None:
        category.name = payload.name.strip()
        category.slug = _unique_category_slug(db, shop_id, category.name, exclude_id=category.id)
    if payload.description is not None:
        category.description = payload.description
    if payload.display_order is not None:
        category.display_order = payload.display_order
    if payload.is_active is not None:
        category.is_active = payload.is_active

    db.commit()
    db.refresh(category)

    product_count = db.execute(
        select(func.count(Product.id)).where(
            Product.category_id == category.id,
            Product.deleted_at.is_(None),
        )
    ).scalar_one()

    return ShopCategoryResponse(
        id=category.id,
        shop_id=category.shop_id,
        name=category.name,
        slug=category.slug,
        description=category.description,
        display_order=category.display_order,
        is_active=category.is_active,
        product_count=product_count or 0,
        created_at=category.created_at,
    )


def delete_shop_category(
    db: Session,
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    user_id: uuid.UUID,
) -> dict:
    verify_shop_member(db, shop_id, user_id)

    category = db.execute(
        select(ShopCategory).where(
            ShopCategory.id == category_id,
            ShopCategory.shop_id == shop_id,
            ShopCategory.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not category:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")

    # Products delete nahi honge—uncategorized (NULL) me shift ho jayenge
    products = db.execute(
        select(Product).where(Product.category_id == category.id)
    ).scalars().all()
    for prod in products:
        prod.category_id = None

    category.is_active = False
    category.deleted_at = _utcnow()
    db.commit()

    return {"status": "deleted", "category_id": str(category_id), "uncategorized_products": len(products)}


# ==================== PRODUCTS & VARIANTS ====================

def _serialize_product(db: Session, product: Product) -> ProductResponse:
    active_variants = [v for v in product.variants if v.deleted_at is None]
    variant_ids = [v.id for v in active_variants]

    inv_map: dict[uuid.UUID, Inventory] = {}
    if variant_ids:
        inv_rows = db.execute(
            select(Inventory).where(
                Inventory.shop_id == product.shop_id,
                Inventory.variant_id.in_(variant_ids),
            )
        ).scalars().all()
        inv_map = {row.variant_id: row for row in inv_rows}

    variant_responses: list[ProductVariantResponse] = []
    prices: list[Decimal] = []
    total_stock = Decimal("0")

    for v in active_variants:
        inv = inv_map.get(v.id)
        stock = Decimal(str(inv.stock_quantity)) if inv else Decimal("0")
        if v.is_active:
            prices.append(Decimal(str(v.price)))
            total_stock += stock
        variant_responses.append(
            ProductVariantResponse(
                id=v.id,
                product_id=v.product_id,
                sku=v.sku,
                variant_label=v.variant_label,
                attributes=v.attributes or {},
                price=Decimal(str(v.price)),
                mrp=Decimal(str(v.mrp)) if v.mrp is not None else None,
                is_default=v.is_default,
                is_active=v.is_active,
                stock_quantity=stock,
                inventory_id=inv.id if inv else None,
            )
        )

    sorted_images = sorted(
        product.images,
        key=lambda img: (not img.is_primary, img.display_order, img.created_at),
    )
    primary_url = sorted_images[0].image_url if sorted_images else None

    return ProductResponse(
        id=product.id,
        shop_id=product.shop_id,
        category_id=product.category_id,
        category_name=product.category.name if product.category else None,
        name=product.name,
        slug=product.slug,
        brand=product.brand,
        description=product.description,
        is_active=product.is_active,
        min_price=min(prices) if prices else None,
        max_price=max(prices) if prices else None,
        total_stock=total_stock,
        primary_image_url=primary_url,
        variants=variant_responses,
        images=[ProductImageResponse.model_validate(img) for img in sorted_images],
        created_at=product.created_at,
    )


def _create_variant_with_inventory(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    v_payload: ProductVariantCreate,
) -> ProductVariant:
    variant = ProductVariant(
        product_id=product_id,
        sku=v_payload.sku,
        variant_label=v_payload.variant_label.strip(),
        attributes=v_payload.attributes or {},
        price=v_payload.price,
        mrp=v_payload.mrp,
        is_default=v_payload.is_default,
        is_active=True,
    )
    db.add(variant)
    db.flush()

    inv = Inventory(
        shop_id=shop_id,
        variant_id=variant.id,
        stock_quantity=v_payload.initial_stock,
        selling_price=v_payload.price,
        purchase_price=v_payload.purchase_price,
        minimum_stock=v_payload.minimum_stock,
        is_public=v_payload.is_public,
        price_is_public=v_payload.price_is_public,
        stock_status_is_public=v_payload.stock_status_is_public,
        is_active=True,
    )
    db.add(inv)
    return variant


def create_shop_product(
    db: Session,
    shop_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ProductCreate,
) -> ProductResponse:
    verify_shop_member(db, shop_id, user_id)

    if payload.category_id is not None:
        cat = db.execute(
            select(ShopCategory).where(
                ShopCategory.id == payload.category_id,
                ShopCategory.shop_id == shop_id,
                ShopCategory.deleted_at.is_(None),
            )
        ).scalar_one_or_none()
        if not cat:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Selected category does not belong to this shop",
            )

    variants_to_create = list(payload.variants)
    if not variants_to_create:
        if payload.default_price is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Either provide at least one variant or specify default_price",
            )
        variants_to_create = [
            ProductVariantCreate(
                variant_label="Standard",
                attributes={},
                price=payload.default_price,
                mrp=payload.default_mrp,
                is_default=True,
                initial_stock=payload.initial_stock,
            )
        ]
    elif not any(v.is_default for v in variants_to_create):
        variants_to_create[0].is_default = True

    product = Product(
        shop_id=shop_id,
        category_id=payload.category_id,
        name=payload.name.strip(),
        slug=_unique_product_slug(db, shop_id, payload.name),
        brand=payload.brand.strip() if payload.brand else None,
        description=payload.description,
        is_active=payload.is_active,
    )
    db.add(product)
    db.flush()

    for v_payload in variants_to_create:
        _create_variant_with_inventory(db, shop_id, product.id, v_payload)

    db.commit()

    loaded = db.execute(
        select(Product)
        .options(
            selectinload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.images),
        )
        .where(Product.id == product.id)
    ).scalar_one()

    return _serialize_product(db, loaded)


def list_shop_products(
    db: Session,
    shop_id: uuid.UUID,
    category_id: uuid.UUID | None = None,
    q: str | None = None,
    include_inactive: bool = False,
) -> list[ProductResponse]:
    stmt = (
        select(Product)
        .options(
            selectinload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.images),
        )
        .where(
            Product.shop_id == shop_id,
            Product.deleted_at.is_(None),
        )
        .order_by(Product.created_at.desc())
    )
    if not include_inactive:
        stmt = stmt.where(Product.is_active.is_(True))
    if category_id is not None:
        stmt = stmt.where(Product.category_id == category_id)
    if q and q.strip():
        like = f"%{q.strip()}%"
        stmt = stmt.where(
            Product.name.ilike(like) | Product.brand.ilike(like) | Product.description.ilike(like)
        )

    products = db.execute(stmt).scalars().all()
    return [_serialize_product(db, p) for p in products]


def get_product_detail(db: Session, product_id: uuid.UUID) -> ProductResponse:
    product = db.execute(
        select(Product)
        .options(
            selectinload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.images),
        )
        .where(Product.id == product_id, Product.deleted_at.is_(None))
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return _serialize_product(db, product)


def update_shop_product(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ProductUpdate,
) -> ProductResponse:
    verify_shop_member(db, shop_id, user_id)

    product = db.execute(
        select(Product)
        .options(
            selectinload(Product.category),
            selectinload(Product.variants),
            selectinload(Product.images),
        )
        .where(
            Product.id == product_id,
            Product.shop_id == shop_id,
            Product.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if payload.name is not None:
        product.name = payload.name.strip()
        product.slug = _unique_product_slug(db, shop_id, product.name, exclude_id=product.id)
    if payload.clear_category:
        product.category_id = None
    elif payload.category_id is not None:
        cat = db.execute(
            select(ShopCategory).where(
                ShopCategory.id == payload.category_id,
                ShopCategory.shop_id == shop_id,
                ShopCategory.deleted_at.is_(None),
            )
        ).scalar_one_or_none()
        if not cat:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid category for this shop")
        product.category_id = payload.category_id
    if payload.brand is not None:
        product.brand = payload.brand.strip() or None
    if payload.description is not None:
        product.description = payload.description
    if payload.is_active is not None:
        product.is_active = payload.is_active

    db.commit()
    db.refresh(product)
    return get_product_detail(db, product.id)


def delete_shop_product(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    user_id: uuid.UUID,
) -> dict:
    verify_shop_member(db, shop_id, user_id)

    product = db.execute(
        select(Product)
        .options(selectinload(Product.variants))
        .where(
            Product.id == product_id,
            Product.shop_id == shop_id,
            Product.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    now = _utcnow()
    product.is_active = False
    product.deleted_at = now
    for v in product.variants:
        v.is_active = False
        v.deleted_at = now

    db.commit()
    return {"status": "deleted", "product_id": str(product_id)}


# ==================== VARIANT MANAGEMENT ====================

def add_product_variant(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ProductVariantCreate,
) -> ProductVariantResponse:
    verify_shop_member(db, shop_id, user_id)

    product = db.execute(
        select(Product).where(
            Product.id == product_id,
            Product.shop_id == shop_id,
            Product.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    variant = _create_variant_with_inventory(db, shop_id, product.id, payload)
    db.commit()
    db.refresh(variant)

    inv = db.execute(
        select(Inventory).where(Inventory.shop_id == shop_id, Inventory.variant_id == variant.id)
    ).scalar_one_or_none()

    return ProductVariantResponse(
        id=variant.id,
        product_id=variant.product_id,
        sku=variant.sku,
        variant_label=variant.variant_label,
        attributes=variant.attributes or {},
        price=Decimal(str(variant.price)),
        mrp=Decimal(str(variant.mrp)) if variant.mrp is not None else None,
        is_default=variant.is_default,
        is_active=variant.is_active,
        stock_quantity=Decimal(str(inv.stock_quantity)) if inv else Decimal("0"),
        inventory_id=inv.id if inv else None,
    )


def update_product_variant(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    variant_id: uuid.UUID,
    user_id: uuid.UUID,
    payload: ProductVariantUpdate,
) -> ProductVariantResponse:
    verify_shop_member(db, shop_id, user_id)

    variant = db.execute(
        select(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            ProductVariant.id == variant_id,
            ProductVariant.product_id == product_id,
            Product.shop_id == shop_id,
            ProductVariant.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variant not found")

    if payload.variant_label is not None:
        variant.variant_label = payload.variant_label.strip()
    if payload.attributes is not None:
        variant.attributes = payload.attributes
    if payload.sku is not None:
        variant.sku = payload.sku
    if payload.price is not None:
        variant.price = payload.price
    if payload.mrp is not None:
        variant.mrp = payload.mrp
    if payload.is_default is not None:
        variant.is_default = payload.is_default
    if payload.is_active is not None:
        variant.is_active = payload.is_active

    inv = db.execute(
        select(Inventory).where(Inventory.shop_id == shop_id, Inventory.variant_id == variant.id)
    ).scalar_one_or_none()
    if inv and payload.price is not None:
        inv.selling_price = payload.price
    if inv and payload.is_active is not None:
        inv.is_active = payload.is_active

    db.commit()
    db.refresh(variant)

    return ProductVariantResponse(
        id=variant.id,
        product_id=variant.product_id,
        sku=variant.sku,
        variant_label=variant.variant_label,
        attributes=variant.attributes or {},
        price=Decimal(str(variant.price)),
        mrp=Decimal(str(variant.mrp)) if variant.mrp is not None else None,
        is_default=variant.is_default,
        is_active=variant.is_active,
        stock_quantity=Decimal(str(inv.stock_quantity)) if inv else Decimal("0"),
        inventory_id=inv.id if inv else None,
    )


def delete_product_variant(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    variant_id: uuid.UUID,
    user_id: uuid.UUID,
) -> dict:
    verify_shop_member(db, shop_id, user_id)

    variant = db.execute(
        select(ProductVariant)
        .join(Product, Product.id == ProductVariant.product_id)
        .where(
            ProductVariant.id == variant_id,
            ProductVariant.product_id == product_id,
            Product.shop_id == shop_id,
            ProductVariant.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variant not found")

    active_count = db.execute(
        select(func.count(ProductVariant.id)).where(
            ProductVariant.product_id == product_id,
            ProductVariant.deleted_at.is_(None),
        )
    ).scalar_one()
    if active_count <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A product must have at least one variant. Delete the product instead.",
        )

    variant.is_active = False
    variant.deleted_at = _utcnow()
    db.commit()
    return {"status": "deleted", "variant_id": str(variant_id)}


# ==================== PRODUCT IMAGES ====================

async def upload_product_image(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    user_id: uuid.UUID,
    file: UploadFile,
    variant_id: uuid.UUID | None = None,
    is_primary: bool = False,
) -> ProductImageResponse:
    verify_shop_member(db, shop_id, user_id)

    product = db.execute(
        select(Product).where(
            Product.id == product_id,
            Product.shop_id == shop_id,
            Product.deleted_at.is_(None),
        )
    ).scalar_one_or_none()
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")

    if variant_id is not None:
        v = db.execute(
            select(ProductVariant).where(
                ProductVariant.id == variant_id,
                ProductVariant.product_id == product_id,
                ProductVariant.deleted_at.is_(None),
            )
        ).scalar_one_or_none()
        if not v:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid variant_id")

    image_url = await save_product_image(file, subdir=f"shops/{shop_id}/products")

    existing_images = db.execute(
        select(ProductImage).where(ProductImage.product_id == product_id)
    ).scalars().all()

    if is_primary or not existing_images:
        for img in existing_images:
            img.is_primary = False
        is_primary = True

    image_row = ProductImage(
        product_id=product_id,
        variant_id=variant_id,
        image_url=image_url,
        display_order=len(existing_images),
        is_primary=is_primary,
    )
    db.add(image_row)
    db.commit()
    db.refresh(image_row)
    return ProductImageResponse.model_validate(image_row)


def delete_product_image(
    db: Session,
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    image_id: uuid.UUID,
    user_id: uuid.UUID,
) -> dict:
    verify_shop_member(db, shop_id, user_id)

    image_row = db.execute(
        select(ProductImage)
        .join(Product, Product.id == ProductImage.product_id)
        .where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
            Product.shop_id == shop_id,
        )
    ).scalar_one_or_none()
    if not image_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Image not found")

    url = image_row.image_url
    db.delete(image_row)
    db.commit()
    delete_uploaded_image(url)
    return {"status": "deleted", "image_id": str(image_id)}