import uuid
from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.catalogue.schemas import (
    CategoryCreate,
    CategoryResponse,
    ProductCreate,
    ProductResponse,
    ProductVariantResponse,
)
from app.modules.catalogue.service import (
    create_category,
    create_product,
    list_categories,
    search_products,
)

router = APIRouter(prefix="/catalogue", tags=["Catalogue"])


def _to_product_response(prod, variant) -> ProductResponse:
    return ProductResponse(
        id=prod.id,
        category_id=prod.category_id,
        name=prod.name,
        normalized_name=prod.normalized_name,
        brand=prod.brand,
        description=prod.description,
        base_unit=prod.base_unit,
        is_active=prod.is_active,
        default_variant=(
            ProductVariantResponse.model_validate(variant) if variant else None
        ),
    )


@router.post(
    "/categories",
    response_model=CategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_category_endpoint(
    payload: CategoryCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    return create_category(db=db, payload=payload)


@router.get("/categories", response_model=list[CategoryResponse])
def list_categories_endpoint(db: Session = Depends(get_db)):
    return list_categories(db=db)


@router.post(
    "/products",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_product_endpoint(
    payload: ProductCreate,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    product, variant = create_product(db=db, payload=payload)
    return _to_product_response(product, variant)


@router.get("/products", response_model=list[ProductResponse])
def search_products_endpoint(
    q: str | None = Query(default=None),
    category_id: uuid.UUID | None = Query(default=None),
    db: Session = Depends(get_db),
):
    items = search_products(db=db, q=q, category_id=category_id)
    return [_to_product_response(prod, var) for prod, var in items]