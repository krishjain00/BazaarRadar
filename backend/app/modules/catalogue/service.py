import re
import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.catalogue.schemas import (
    CategoryCreate,
    ProductCreate,
    ShopProductListingCreate,
)

from database.models.catalogue import (
    Category,
    Product,
    ProductVariant,
    ShopProductListing,
    ShopCategory,
)

from database.models.shops import Shop, ShopMember


def _normalize_name(name: str) -> str:
    return re.sub(r"\s+", " ", name.strip().lower())


def create_category(db: Session, payload: CategoryCreate) -> Category:
    existing = db.scalar(
        select(Category).where(func.lower(Category.slug) == payload.slug.strip().lower())
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Category slug already exists",
        )

    if payload.parent_category_id:
        parent = db.get(Category, payload.parent_category_id)
        if not parent:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Parent category not found",
            )

    category = Category(
        name=payload.name.strip(),
        slug=payload.slug.strip().lower(),
        parent_category_id=payload.parent_category_id,
        is_active=True,
    )
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def list_categories(db: Session) -> list[Category]:
    stmt = select(Category).where(Category.is_active.is_(True)).order_by(Category.name.asc())
    return list(db.scalars(stmt).all())


def create_product(db: Session, payload: ProductCreate) -> tuple[Product, ProductVariant]:
    category = db.get(Category, payload.category_id)
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Category not found",
        )

    product = Product(
        category_id=payload.category_id,
        name=payload.name.strip(),
        normalized_name=_normalize_name(payload.name),
        brand=payload.brand.strip() if payload.brand else None,
        description=payload.description,
        base_unit=payload.base_unit.strip(),
        is_active=True,
    )
    db.add(product)
    db.flush()

    variant = ProductVariant(
        product_id=product.id,
        variant_name=payload.variant_name.strip() or "Default",
        attributes=payload.attributes or {},
        sku=payload.sku.strip() if payload.sku else None,
        barcode=payload.barcode.strip() if payload.barcode else None,
        is_active=True,
    )
    db.add(variant)
    db.commit()
    db.refresh(product)
    db.refresh(variant)
    return product, variant


def search_products(
    db: Session,
    q: str | None = None,
    category_id: uuid.UUID | None = None,
) -> list[tuple[Product, ProductVariant | None]]:
    stmt = select(Product).where(Product.is_active.is_(True))
    if category_id:
        stmt = stmt.where(Product.category_id == category_id)
    if q and q.strip():
        pattern = f"%{q.strip().lower()}%"
        stmt = stmt.where(
            func.lower(Product.normalized_name).like(pattern)
            | func.lower(func.coalesce(Product.brand, "")).like(pattern)
        )

    products = list(db.scalars(stmt.order_by(Product.name.asc())).all())
    result: list[tuple[Product, ProductVariant | None]] = []
    for prod in products:
        variant = db.scalar(
            select(ProductVariant)
            .where(ProductVariant.product_id == prod.id, ProductVariant.is_active.is_(True))
            .limit(1)
        )
        result.append((prod, variant))
    return result

def add_shop_product_listing(
    db: Session,
    shop_id: uuid.UUID,
    payload: ShopProductListingCreate,
    user_id: uuid.UUID,
) -> ShopProductListing:

    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    member = db.scalar(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    )

    role = member.shop_role if member else None

    if shop.created_by_user_id == user_id:
        role = "OWNER"

    if role not in ("OWNER", "MANAGER"):
        raise HTTPException(
            status_code=403,
            detail="Only shop owner or manager can manage listings",
        )

    variant = db.get(ProductVariant, payload.variant_id)

    if not variant or not variant.is_active:
        raise HTTPException(
            status_code=404,
            detail="Active product variant not found",
        )

    product = db.get(Product, variant.product_id)

    if not product or not product.is_active:
        raise HTTPException(
            status_code=404,
            detail="Active product not found",
        )

    shop_category = db.get(
        ShopCategory,
        (shop_id, product.category_id),
    )

    if not shop_category:
        raise HTTPException(
            status_code=400,
            detail="Shop must be assigned to this product category first",
        )

    listing = db.scalar(
        select(ShopProductListing).where(
            ShopProductListing.shop_id == shop_id,
            ShopProductListing.variant_id == payload.variant_id,
        )
    )

    if listing:
        listing.is_public = payload.is_public
    else:
        listing = ShopProductListing(
            shop_id=shop_id,
            variant_id=payload.variant_id,
            is_public=payload.is_public,
        )
        db.add(listing)

    db.commit()
    db.refresh(listing)

    return listing


def remove_shop_product_listing(
    db: Session,
    shop_id: uuid.UUID,
    variant_id: uuid.UUID,
    user_id: uuid.UUID,
) -> ShopProductListing:

    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    member = db.scalar(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    )

    role = member.shop_role if member else None

    if shop.created_by_user_id == user_id:
        role = "OWNER"

    if role not in ("OWNER", "MANAGER"):
        raise HTTPException(
            status_code=403,
            detail="Only shop owner or manager can manage listings",
        )

    listing = db.scalar(
        select(ShopProductListing).where(
            ShopProductListing.shop_id == shop_id,
            ShopProductListing.variant_id == variant_id,
        )
    )

    if not listing:
        raise HTTPException(status_code=404, detail="Listing not found")

    # Soft unlisting: inventory and sales history remain safe.
    listing.is_public = False

    db.commit()
    db.refresh(listing)

    return listing

def assign_shop_category(
    db: Session,
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    user_id: uuid.UUID,
) -> ShopCategory:

    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    member = db.scalar(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    )

    role = member.shop_role if member else None

    if shop.created_by_user_id == user_id:
        role = "OWNER"

    if role not in ("OWNER", "MANAGER"):
        raise HTTPException(
            status_code=403,
            detail="Only shop owner or manager can manage categories",
        )

    category = db.get(Category, category_id)

    if not category or not category.is_active:
        raise HTTPException(status_code=404, detail="Active category not found")

    existing = db.get(
        ShopCategory,
        (shop_id, category_id),
    )

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Category already assigned to this shop",
        )

    shop_category = ShopCategory(
        shop_id=shop_id,
        category_id=category_id,
    )

    db.add(shop_category)
    db.commit()
    db.refresh(shop_category)

    return shop_category


def list_shop_categories(
    db: Session,
    shop_id: uuid.UUID,
):
    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    stmt = (
        select(ShopCategory, Category.name)
        .join(Category, Category.id == ShopCategory.category_id)
        .where(ShopCategory.shop_id == shop_id)
        .order_by(Category.name.asc())
    )

    rows = db.execute(stmt).all()

    return [
        {
            "shop_id": shop_category.shop_id,
            "category_id": shop_category.category_id,
            "category_name": category_name,
        }
        for shop_category, category_name in rows
    ]


def remove_shop_category(
    db: Session,
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    user_id: uuid.UUID,
):
    shop = db.get(Shop, shop_id)

    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")

    member = db.scalar(
        select(ShopMember).where(
            ShopMember.shop_id == shop_id,
            ShopMember.user_id == user_id,
        )
    )

    role = member.shop_role if member else None

    if shop.created_by_user_id == user_id:
        role = "OWNER"

    if role not in ("OWNER", "MANAGER"):
        raise HTTPException(
            status_code=403,
            detail="Only shop owner or manager can manage categories",
        )

    shop_category = db.get(
        ShopCategory,
        (shop_id, category_id),
    )

    if not shop_category:
        raise HTTPException(
            status_code=404,
            detail="Shop category not found",
        )

    db.delete(shop_category)
    db.commit()

    return {"message": "Category removed from shop successfully"}