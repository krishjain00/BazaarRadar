import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.core.permissions import require_admin_user

from app.modules.catalogue.schemas import (
    CategoryCreate,
    CategoryResponse,
    ProductCreate,
    ProductResponse,
    ProductVariantResponse,
    ShopProductListingCreate,
    ShopProductListingResponse,
    ShopCategoryResponse,
)

from app.modules.catalogue.service import (
    create_category,
    create_product,
    list_categories,
    search_products,
    add_shop_product_listing,
    remove_shop_product_listing,
    assign_shop_category,
    list_shop_categories,
    remove_shop_category,
)

from database.models.catalogue import Category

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
    _=Depends(require_admin_user),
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
    _=Depends(require_admin_user),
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


@router.post(
    "/shops/{shop_id}/listings",
    response_model=ShopProductListingResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_shop_product_listing_endpoint(
    shop_id: uuid.UUID,
    payload: ShopProductListingCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return add_shop_product_listing(
        db=db,
        shop_id=shop_id,
        payload=payload,
        user_id=current_user.id,
    )


@router.delete(
    "/shops/{shop_id}/listings/{variant_id}",
    response_model=ShopProductListingResponse,
)
def remove_shop_product_listing_endpoint(
    shop_id: uuid.UUID,
    variant_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return remove_shop_product_listing(
        db=db,
        shop_id=shop_id,
        variant_id=variant_id,
        user_id=current_user.id,
    )
    
@router.post(
    "/shops/{shop_id}/categories/{category_id}",
    response_model=ShopCategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def assign_shop_category_endpoint(
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    shop_category = assign_shop_category(
        db=db,
        shop_id=shop_id,
        category_id=category_id,
        user_id=current_user.id,
    )

    category = db.get(Category, category_id)

    return ShopCategoryResponse(
        shop_id=shop_category.shop_id,
        category_id=shop_category.category_id,
        category_name=category.name,
    )


@router.get(
    "/shops/{shop_id}/categories",
    response_model=list[ShopCategoryResponse],
)
def list_shop_categories_endpoint(
    shop_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    return list_shop_categories(
        db=db,
        shop_id=shop_id,
    )


@router.delete(
    "/shops/{shop_id}/categories/{category_id}",
    status_code=status.HTTP_200_OK,
)
def remove_shop_category_endpoint(
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return remove_shop_category(
        db=db,
        shop_id=shop_id,
        category_id=category_id,
        user_id=current_user.id,
    )