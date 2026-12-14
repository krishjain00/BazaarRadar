import re
import uuid
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.modules.catalogue.schemas import CategoryCreate, ProductCreate
from database.models.catalogue import Category, Product, ProductVariant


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