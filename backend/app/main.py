from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import get_db


app = FastAPI(title="BazaarRadar API")


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.get("/health/db")
def database_health_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))

    return {
        "status": "ok",
        "database": "connected"
    }


from app.modules.auth.router import router as auth_router

app.include_router(auth_router)

from app.modules.shops.router import router as shops_router

app.include_router(shops_router)


from app.modules.catalogue.router import router as catalogue_router
from app.modules.inventory.router import router as inventory_router

app.include_router(catalogue_router)
app.include_router(inventory_router)


from app.modules.discovery.router import router as discovery_router

app.include_router(discovery_router)

from app.modules.sales.router import router as sales_router

app.include_router(sales_router)


from app.modules.admin.router import router as admin_router
from app.modules.enquiries.router import router as enquiries_router
from app.modules.sales.router import router as sales_router

app.include_router(sales_router)
app.include_router(enquiries_router)
app.include_router(admin_router)

from fastapi.middleware.cors import CORSMiddleware

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # hackathon local dev ke liye; prod mein specific origin rakhein
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)