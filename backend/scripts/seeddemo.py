import os
import sys
import uuid
import inspect
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")))

from sqlalchemy import func, select
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.modules.catalogue.schemas import CategoryCreate, ProductCreate
from app.modules.catalogue.service import create_category, create_product
from app.modules.inventory.schemas import InventoryUpsert
from app.modules.inventory.service import upsert_inventory
from app.modules.shops.schemas import ShopCreate
from app.modules.shops.service import create_shop
from database.models.catalogue import Category, Product, ProductVariant
from database.models.shops import Shop
from database.models.users import User


def get_or_create_demo_user(db) -> User:
    email = "gauravahuja9962@gmail.com"
    user = db.scalar(select(User).where(func.lower(User.email) == email))
    if user:
        return user
    user = User(
        full_name="Gaurav ahuja",
        email=email,
        password_hash=hash_password("Ahuja@123"),
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def get_or_create_category(db, name: str, slug: str) -> Category:
    existing = db.scalar(select(Category).where(func.lower(Category.slug) == slug.lower()))
    if existing:
        return existing
    return create_category(db, CategoryCreate(name=name, slug=slug, parent_category_id=None))


def get_or_create_product(
    db,
    category_id: uuid.UUID,
    name: str,
    brand: str,
    base_unit: str,
    variant_name: str,
    sku: str,
) -> tuple[Product, ProductVariant]:
    existing_prod = db.scalar(
        select(Product).where(func.lower(Product.name) == name.strip().lower())
    )
    if existing_prod:
        variant = db.scalar(
            select(ProductVariant).where(ProductVariant.product_id == existing_prod.id)
        )
        if variant:
            return existing_prod, variant
    return create_product(
        db,
        ProductCreate(
            category_id=category_id,
            name=name,
            brand=brand,
            description=f"{brand} - {name}",
            base_unit=base_unit,
            variant_name=variant_name,
            attributes={},
            sku=sku,
            barcode=None,
        ),
    )


def get_or_create_shop(
    db,
    user: User,
    name: str,
    city: str,
    address_line: str,
    lat: float,
    lng: float,
    phone: str,
) -> Shop:
    existing = db.scalar(select(Shop).where(func.lower(Shop.name) == name.strip().lower()))
    if existing:
        return existing

    shop_payload = ShopCreate(
        name=name,
        description="Demo shop for BazaarRadar",
        phone=phone,
        whatsapp_number=phone,
        address_line=address_line,
        city=city,
        state="Madhya Pradesh",
        postal_code="456010",
        latitude=lat,
        longitude=lng,
        participation_mode="BASIC",
        show_products=True,
        show_prices=True,
        show_stock_status=True,
    )

    sig = inspect.signature(create_shop)
    kwargs = {"db": db}

    if "payload" in sig.parameters:
        kwargs["payload"] = shop_payload
    elif "data" in sig.parameters:
        kwargs["data"] = shop_payload

    for param_name in ("user", "current_user"):
        if param_name in sig.parameters:
            kwargs[param_name] = user
            break
    else:
        for param_name in ("user_id", "owner_id", "created_by_user_id"):
            if param_name in sig.parameters:
                kwargs[param_name] = user.id
                break

    return create_shop(**kwargs)


def run_seed():
    db = SessionLocal()
    try:
        user = get_or_create_demo_user(db)

        kirana = get_or_create_category(db, "Kirana & Grocery", "kirana-grocery")
        dairy = get_or_create_category(db, "Dairy & Beverages", "dairy-beverages")

        _, atta_var = get_or_create_product(
            db, kirana.id, "Aashirvaad Atta 5kg", "Aashirvaad", "kg", "5 kg Pack", "DEMO-ATTA-5KG"
        )
        _, rice_var = get_or_create_product(
            db, kirana.id, "India Gate Basmati Rice 1kg", "India Gate", "kg", "1 kg Pack", "DEMO-RICE-1KG"
        )
        _, milk_var = get_or_create_product(
            db, dairy.id, "Amul Taaza Milk 500ml", "Amul", "ml", "500 ml Pouch", "DEMO-MILK-500ML"
        )

        # Nearby shops around Ujjain (23.1793, 75.7849)
        shop_b = get_or_create_shop(
            db,
            user,
            "Malwa Kirana Mart",
            "Ujjain",
            "Tower Chowk Road",
            23.1815,
            75.7865,
            "9876543211",
        )
        shop_c = get_or_create_shop(
            db,
            user,
            "Mahakal Super Store",
            "Ujjain",
            "Dewas Gate Main Road",
            23.1755,
            75.7890,
            "9876543212",
        )

        upsert_inventory(
            db,
            InventoryUpsert(
                shop_id=shop_b.id,
                variant_id=atta_var.id,
                stock_quantity=15,
                selling_price=235,
                purchase_price=210,
                minimum_stock=3,
                is_public=True,
                price_is_public=True,
                stock_status_is_public=True,
                note="Demo stock",
            ),
            user_id=user.id,
        )
        upsert_inventory(
            db,
            InventoryUpsert(
                shop_id=shop_b.id,
                variant_id=rice_var.id,
                stock_quantity=30,
                selling_price=125,
                purchase_price=105,
                minimum_stock=5,
                is_public=True,
                price_is_public=True,
                stock_status_is_public=True,
                note="Demo stock",
            ),
            user_id=user.id,
        )
        upsert_inventory(
            db,
            InventoryUpsert(
                shop_id=shop_c.id,
                variant_id=milk_var.id,
                stock_quantity=40,
                selling_price=27,
                purchase_price=24,
                minimum_stock=10,
                is_public=True,
                price_is_public=True,
                stock_status_is_public=True,
                note="Demo stock",
            ),
            user_id=user.id,
        )

        print("Demo seed completed successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    run_seed()