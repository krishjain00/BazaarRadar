import uuid

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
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
from app.modules.catalogue.service import (
    add_product_variant,
    create_shop_category,
    create_shop_product,
    delete_product_image,
    delete_product_variant,
    delete_shop_category,
    delete_shop_product,
    get_product_detail,
    list_business_types,
    list_shop_categories,
    list_shop_products,
    update_product_variant,
    update_shop_category,
    update_shop_product,
    upload_product_image,
)

router = APIRouter(prefix="/catalogue", tags=["Catalogue"])


# ---------- Platform Business Verticals ----------

@router.get("/business-types", response_model=list[BusinessTypeItem])
def list_business_types_endpoint():
    return list_business_types()


# ---------- Shop Categories (Shopkeeper Owned) ----------

@router.post(
    "/shops/{shop_id}/categories",
    response_model=ShopCategoryResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_shop_category_endpoint(
    shop_id: uuid.UUID,
    payload: ShopCategoryCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return create_shop_category(db=db, shop_id=shop_id, user_id=current_user.id, payload=payload)


@router.get("/shops/{shop_id}/categories", response_model=list[ShopCategoryResponse])
def list_shop_categories_endpoint(
    shop_id: uuid.UUID,
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return list_shop_categories(db=db, shop_id=shop_id, include_inactive=include_inactive)


@router.patch(
    "/shops/{shop_id}/categories/{category_id}",
    response_model=ShopCategoryResponse,
)
def update_shop_category_endpoint(
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    payload: ShopCategoryUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return update_shop_category(
        db=db,
        shop_id=shop_id,
        category_id=category_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.delete("/shops/{shop_id}/categories/{category_id}", status_code=status.HTTP_200_OK)
def delete_shop_category_endpoint(
    shop_id: uuid.UUID,
    category_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return delete_shop_category(
        db=db, shop_id=shop_id, category_id=category_id, user_id=current_user.id
    )


# ---------- Shop Products (Shopkeeper Owned) ----------

@router.post(
    "/shops/{shop_id}/products",
    response_model=ProductResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_shop_product_endpoint(
    shop_id: uuid.UUID,
    payload: ProductCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return create_shop_product(db=db, shop_id=shop_id, user_id=current_user.id, payload=payload)


@router.get("/shops/{shop_id}/products", response_model=list[ProductResponse])
def list_shop_products_endpoint(
    shop_id: uuid.UUID,
    category_id: uuid.UUID | None = Query(default=None),
    q: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    return list_shop_products(
        db=db,
        shop_id=shop_id,
        category_id=category_id,
        q=q,
        include_inactive=include_inactive,
    )


@router.get("/products/{product_id}", response_model=ProductResponse)
def get_product_detail_endpoint(
    product_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    return get_product_detail(db=db, product_id=product_id)


@router.patch("/shops/{shop_id}/products/{product_id}", response_model=ProductResponse)
def update_shop_product_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    payload: ProductUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return update_shop_product(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.delete("/shops/{shop_id}/products/{product_id}", status_code=status.HTTP_200_OK)
def delete_shop_product_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return delete_shop_product(
        db=db, shop_id=shop_id, product_id=product_id, user_id=current_user.id
    )


# ---------- Product Variants (S, M, L, XL / Colors / Packs) ----------

@router.post(
    "/shops/{shop_id}/products/{product_id}/variants",
    response_model=ProductVariantResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_product_variant_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    payload: ProductVariantCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return add_product_variant(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.patch(
    "/shops/{shop_id}/products/{product_id}/variants/{variant_id}",
    response_model=ProductVariantResponse,
)
def update_product_variant_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    variant_id: uuid.UUID,
    payload: ProductVariantUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return update_product_variant(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        variant_id=variant_id,
        user_id=current_user.id,
        payload=payload,
    )


@router.delete(
    "/shops/{shop_id}/products/{product_id}/variants/{variant_id}",
    status_code=status.HTTP_200_OK,
)
def delete_product_variant_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    variant_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return delete_product_variant(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        variant_id=variant_id,
        user_id=current_user.id,
    )


# ---------- Product Images ----------

@router.post(
    "/shops/{shop_id}/products/{product_id}/images",
    response_model=ProductImageResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_product_image_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    file: UploadFile = File(...),
    variant_id: uuid.UUID | None = Form(default=None),
    is_primary: bool = Form(default=False),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return await upload_product_image(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        user_id=current_user.id,
        file=file,
        variant_id=variant_id,
        is_primary=is_primary,
    )


@router.delete(
    "/shops/{shop_id}/products/{product_id}/images/{image_id}",
    status_code=status.HTTP_200_OK,
)
def delete_product_image_endpoint(
    shop_id: uuid.UUID,
    product_id: uuid.UUID,
    image_id: uuid.UUID,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return delete_product_image(
        db=db,
        shop_id=shop_id,
        product_id=product_id,
        image_id=image_id,
        user_id=current_user.id,
    )