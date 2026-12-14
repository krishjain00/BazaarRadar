from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

# In dono imports ko apne auth/db files ke actual path se match kar lena:
# jaise: from app.core.database import get_db (ya app.database)
# aur:   from app.modules.auth.dependencies import get_current_user (ya router/security)
from app.modules.shops.schemas import NearbyShopResponse, ShopCreate, ShopResponse
from app.modules.shops.service import create_shop, get_nearby_shops

from app.core.database import get_db
from app.core.security import get_current_user

router = APIRouter(prefix="/shops", tags=["Shops"])


@router.post("", response_model=ShopResponse, status_code=status.HTTP_201_CREATED)
def create_shop_endpoint(
    payload: ShopCreate,
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
):
    return create_shop(db=db, payload=payload, user_id=current_user.id)


@router.get("/nearby", response_model=list[NearbyShopResponse])
def nearby_shops_endpoint(
    lat: float = Query(..., ge=-90, le=90),
    lng: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(default=5.0, gt=0, le=100),
    city: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    results = get_nearby_shops(
        db=db,
        latitude=lat,
        longitude=lng,
        radius_km=radius_km,
        city=city,
    )
    return [
        NearbyShopResponse(
            **ShopResponse.model_validate(shop).model_dump(),
            distance_meters=round(dist, 2),
        )
        for shop, dist in results
    ]