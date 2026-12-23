import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_current_user
from app.modules.shops.schemas import (
    MyShopResponse,
    NearbyShopResponse,
    ShopCreate,
    ShopMemberAddRequest,
    ShopMemberResponse,
    ShopResponse,
    ShopUpdate,
)
from app.modules.shops.service import (
    add_shop_member,
    create_shop,
    get_nearby_shops,
    get_user_shops,
    update_shop,
)

router = APIRouter(prefix="/shops", tags=["Shops"])


@router.post(
    "",
    response_model=ShopResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_shop_endpoint(
    payload: ShopCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return create_shop(
        db=db,
        payload=payload,
        user_id=current_user.id,
    )
    
@router.get("/me", response_model=list[MyShopResponse])
def my_shops_endpoint(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    results = get_user_shops(
        db=db,
        user_id=current_user.id,
    )

    return [
        MyShopResponse(
            **ShopResponse.model_validate(shop).model_dump(),
            shop_role=member.shop_role,
            joined_at=member.joined_at,
        )
        for shop, member in results
    ]


@router.get("/nearby", response_model=list[NearbyShopResponse])
def nearby_shops_endpoint(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=5.0, gt=0, le=100),
    city: str | None = Query(default=None),
    business_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    results = get_nearby_shops(
        db=db,
        latitude=lat,
        longitude=lng,
        radius_km=radius_km,
        city=city,
        business_type=business_type,
    )

    return [
        NearbyShopResponse(
            **ShopResponse.model_validate(shop).model_dump(),
            distance_meters=round(distance, 2),
        )
        for shop, distance in results
    ]

@router.patch("/{shop_id}", response_model=ShopResponse)
def update_shop_endpoint(
    shop_id: uuid.UUID,
    payload: ShopUpdate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return update_shop(
        db=db,
        shop_id=shop_id,
        payload=payload,
        current_user_id=current_user.id,
    )

@router.post(
    "/{shop_id}/members",
    response_model=ShopMemberResponse,
    status_code=status.HTTP_201_CREATED,
)
def add_shop_member_endpoint(
    shop_id: uuid.UUID,
    payload: ShopMemberAddRequest,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return add_shop_member(
        db=db,
        shop_id=shop_id,
        payload=payload,
        current_user_id=current_user.id,
    )