from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.discovery.schemas import NearbyProductOffer
from app.modules.discovery.service import search_nearby_products

router = APIRouter(prefix="/discovery", tags=["Discovery"])


@router.get("/nearby", response_model=list[NearbyProductOffer])
def nearby_products_endpoint(
    lat: float = Query(...),
    lng: float = Query(...),
    radius_km: float = Query(default=5.0, gt=0, le=100),
    q: str | None = Query(default=None),
    in_stock_only: bool = Query(default=True),
    business_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return search_nearby_products(
        db=db,
        lat=lat,
        lng=lng,
        radius_km=radius_km,
        q=q,
        in_stock_only=in_stock_only,
        business_type=business_type,
    )