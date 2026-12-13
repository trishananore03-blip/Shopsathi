from backend.auth import router as auth_router
from backend.auth import get_current_user
from urllib.request import Request as URLRequest, urlopen
from fastapi.middleware.cors import CORSMiddleware
from datetime import datetime
from pathlib import Path
from uuid import uuid4
import json

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    UploadFile,
    File,
    Request,
)
from fastapi.security import HTTPAuthorizationCredentials
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel, Field, ConfigDict

from backend.database import engine, Base, SessionLocal
from backend.models.product import Product
from backend.models.customer import Customer
from backend.models.udhaar import Udhaar, UdhaarPayment
from backend.models.sale import Sale, SaleItem
from backend.models.user import User


app = FastAPI(title="ShopSathi API")
app.include_router(auth_router)
# ---------------- API AUTHENTICATION MIDDLEWARE ----------------

PUBLIC_PATHS = {
    "/",
    "/health",
    "/api/auth/register",
    "/api/auth/login",
    "/api/auth/me",
    "/api/auth/change-email",
    "/api/auth/change-password",
    "/api/image-search",
    "/docs",
    "/openapi.json",
    "/redoc",
}

@app.middleware("http")
async def protect_business_apis(request: Request, call_next):

    path = request.url.path

    if path.startswith("/api/") and path not in PUBLIC_PATHS:

        authorization = request.headers.get("Authorization", "")

        if not authorization.startswith("Bearer "):
            return JSONResponse(
                status_code=401,
                content={"detail": "Please login to access this resource."}
            )

        token = authorization.replace("Bearer ", "", 1)

        try:
            credentials = HTTPAuthorizationCredentials(
                scheme="Bearer",
                credentials=token
            )

            db = SessionLocal()

            try:
                from backend.auth import get_current_user

                get_current_user(
                    credentials=credentials,
                    db=db
                )
            finally:
                db.close()

        except HTTPException as exc:
            return JSONResponse(
                status_code=exc.status_code,
                content={"detail": exc.detail}
            )
        except Exception:
            return JSONResponse(
                status_code=401,
                content={"detail": "Invalid or expired login session."}
            )

    return await call_next(request)


# ---------------- PRODUCT IMAGE UPLOAD FOLDER ----------------

UPLOAD_DIR = Path(__file__).resolve().parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

app.mount(
    "/uploads",
    StaticFiles(directory=str(UPLOAD_DIR)),
    name="uploads"
)


# ---------------- CORS CONFIGURATION ----------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://shopsathi-03.netlify.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- DATABASE ----------------

Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# ---------------- PRODUCT SCHEMAS ----------------

class ProductCreate(BaseModel):
    name: str
    category: str | None = None
    price: float = Field(gt=0)
    quantity: int = Field(ge=0)
    image_url: str | None = None


class ProductResponse(BaseModel):
    id: int
    name: str
    category: str | None
    price: float
    quantity: int
    image_url: str | None

    model_config = ConfigDict(from_attributes=True)


# ---------------- CUSTOMER SCHEMAS ----------------

class CustomerCreate(BaseModel):
    name: str
    phone: str
    address: str | None = None


class CustomerResponse(BaseModel):
    id: int
    name: str
    phone: str
    address: str | None

    model_config = ConfigDict(from_attributes=True)


# ---------------- UDHAAR SCHEMAS ----------------

class UdhaarCreate(BaseModel):
    customer_id: int
    amount: float = Field(gt=0)
    description: str | None = None


class UdhaarResponse(BaseModel):
    id: int
    customer_id: int
    amount: float
    description: str | None
    created_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


class UdhaarPaymentCreate(BaseModel):
    amount: float = Field(gt=0)


class UdhaarPaymentResponse(BaseModel):
    id: int
    udhaar_id: int
    amount: float
    paid_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


# ---------------- SALES SCHEMAS ----------------

class SaleItemCreate(BaseModel):
    product_id: int
    quantity: int = Field(gt=0)


class SaleCreate(BaseModel):
    customer_id: int | None = None
    payment_method: str = "Cash"
    items: list[SaleItemCreate] = Field(min_length=1)


class SaleItemResponse(BaseModel):
    id: int
    sale_id: int
    product_id: int
    quantity: int
    unit_price: float
    subtotal: float

    model_config = ConfigDict(from_attributes=True)


class SaleResponse(BaseModel):
    id: int
    customer_id: int | None
    total_amount: float
    payment_method: str
    created_at: datetime | None

    model_config = ConfigDict(from_attributes=True)


# ---------------- HOME API ----------------

@app.get("/")
def home():
    return {"message": "Welcome to ShopSathi!"}


# ---------------- HEALTH API ----------------

@app.get("/health")
def health_check():
    return {"status": "ShopSathi is running"}


# =================================================
#                    PRODUCT APIs
# =================================================

# Add Product

@app.post("/api/products", response_model=ProductResponse)
def add_product(
    product: ProductCreate,
    db: Session = Depends(get_db)
):
    new_product = Product(**product.model_dump())

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


# Get All Products

@app.get("/api/products", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).all()


# Upload Product Image from Shopkeeper's Computer

@app.post(
    "/api/products/{product_id}/image",
    response_model=ProductResponse
)
async def upload_product_image(
    product_id: int,
    request: Request,
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    existing_product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if existing_product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    allowed_types = {
        "image/jpeg": ".jpg",
        "image/png": ".png",
        "image/webp": ".webp",
    }

    extension = allowed_types.get(file.content_type)

    if extension is None:
        raise HTTPException(
            status_code=400,
            detail="Only JPG, PNG, and WEBP images are allowed."
        )

    image_bytes = await file.read(5 * 1024 * 1024 + 1)

    if len(image_bytes) > 5 * 1024 * 1024:
        raise HTTPException(
            status_code=400,
            detail="Image size must be 5 MB or less."
        )

    valid_signature = (
        (
            file.content_type == "image/jpeg"
            and image_bytes.startswith(b"\xff\xd8\xff")
        )
        or (
            file.content_type == "image/png"
            and image_bytes.startswith(b"\x89PNG\r\n\x1a\n")
        )
        or (
            file.content_type == "image/webp"
            and image_bytes.startswith(b"RIFF")
            and image_bytes[8:12] == b"WEBP"
        )
    )

    if not valid_signature:
        raise HTTPException(
            status_code=400,
            detail="The selected file is not a valid image."
        )

    filename = f"{uuid4().hex}{extension}"
    destination = UPLOAD_DIR / filename

    destination.write_bytes(image_bytes)

    # Remove the previous locally uploaded image, if present.
    # External image-search URLs are not deleted.
    old_url = existing_product.image_url or ""

    if old_url.startswith("/uploads/"):
        old_name = Path(old_url).name
        old_path = (UPLOAD_DIR / old_name).resolve()

        if (
            old_path.parent == UPLOAD_DIR.resolve()
            and old_path.exists()
        ):
            old_path.unlink()

    existing_product.image_url = (
        f"{str(request.base_url).rstrip('/')}/uploads/{filename}"
    )

    db.commit()
    db.refresh(existing_product)

    return existing_product


# =================================================
#              PRODUCT IMAGE SEARCH API
# =================================================

@app.get("/api/image-search")
def search_product_images(query: str):
    query = query.strip()

    if len(query) < 2:
        raise HTTPException(
            status_code=400,
            detail="Enter at least 2 characters."
        )

    params = urlencode({
        "search_terms": query,
        "search_simple": 1,
        "action": "process",
        "json": 1,
        "page_size": 12,
        "fields": "product_name,brands,image_front_url,image_url,code"
    })

    url = (
        f"https://world.openfoodfacts.org/cgi/search.pl?{params}"
    )

    request = URLRequest(
        url,
        headers={"User-Agent": "ShopSathi/1.0"}
    )

    try:
        with urlopen(request, timeout=10) as response:
            data = json.loads(
                response.read().decode("utf-8")
            )

        results = []
        seen_images = set()

        for item in data.get("products", []):

            image = (
                item.get("image_front_url")
                or item.get("image_url")
            )

            if not image or image in seen_images:
                continue

            if not image.startswith("https://"):
                continue

            results.append({
                "name": item.get(
                    "product_name",
                    "Unknown product"
                ),
                "brand": item.get("brands", ""),
                "image_url": image,
                "code": item.get("code", "")
            })

            seen_images.add(image)

        return results

    except Exception as err:
        print("Image search error:", err)

        raise HTTPException(
            status_code=502,
            detail="Could not connect to the product image service."
        )


# ---------------- LOW STOCK API ----------------

@app.get(
    "/api/products/low-stock",
    response_model=list[ProductResponse]
)
def get_low_stock_products(db: Session = Depends(get_db)):
    return db.query(Product).filter(
        Product.quantity <= 10
    ).all()


# ---------------- UPDATE PRODUCT ----------------

@app.put(
    "/api/products/{product_id}",
    response_model=ProductResponse
)
def update_product(
    product_id: int,
    product: ProductCreate,
    db: Session = Depends(get_db)
):
    existing_product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if existing_product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    for key, value in product.model_dump().items():
        setattr(existing_product, key, value)

    db.commit()
    db.refresh(existing_product)

    return existing_product


# ---------------- DELETE PRODUCT ----------------

@app.delete("/api/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db)
):
    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if product is None:
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    db.delete(product)
    db.commit()

    return {"message": "Product deleted successfully"}


# =================================================
#                    CUSTOMER APIs
# =================================================

@app.post(
    "/api/customers",
    response_model=CustomerResponse
)
def add_customer(
    customer: CustomerCreate,
    db: Session = Depends(get_db)
):
    new_customer = Customer(**customer.model_dump())

    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)

    return new_customer


@app.get(
    "/api/customers",
    response_model=list[CustomerResponse]
)
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).all()


@app.put(
    "/api/customers/{customer_id}",
    response_model=CustomerResponse
)
def update_customer(
    customer_id: int,
    customer: CustomerCreate,
    db: Session = Depends(get_db)
):
    existing_customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if existing_customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    existing_customer.name = customer.name
    existing_customer.phone = customer.phone
    existing_customer.address = customer.address

    db.commit()
    db.refresh(existing_customer)

    return existing_customer


@app.delete("/api/customers/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db)
):
    customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    db.delete(customer)
    db.commit()

    return {"message": "Customer deleted successfully"}


# =================================================
#                     UDHAAR APIs
# =================================================

@app.post(
    "/api/udhaar",
    response_model=UdhaarResponse
)
def add_udhaar(
    udhaar: UdhaarCreate,
    db: Session = Depends(get_db)
):
    customer = db.query(Customer).filter(
        Customer.id == udhaar.customer_id
    ).first()

    if customer is None:
        raise HTTPException(
            status_code=404,
            detail="Customer not found"
        )

    new_udhaar = Udhaar(**udhaar.model_dump())

    db.add(new_udhaar)
    db.commit()
    db.refresh(new_udhaar)

    return new_udhaar


@app.get(
    "/api/udhaar",
    response_model=list[UdhaarResponse]
)
def get_udhaar(db: Session = Depends(get_db)):
    return db.query(Udhaar).all()


@app.post(
    "/api/udhaar/{udhaar_id}/payment",
    response_model=UdhaarPaymentResponse
)
def add_udhaar_payment(
    udhaar_id: int,
    payment: UdhaarPaymentCreate,
    db: Session = Depends(get_db)
):
    udhaar = db.query(Udhaar).filter(
        Udhaar.id == udhaar_id
    ).first()

    if udhaar is None:
        raise HTTPException(
            status_code=404,
            detail="Udhaar record not found"
        )

    new_payment = UdhaarPayment(
        udhaar_id=udhaar_id,
        amount=payment.amount
    )

    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)

    return new_payment


@app.get(
    "/api/udhaar/{udhaar_id}/payments",
    response_model=list[UdhaarPaymentResponse]
)
def get_udhaar_payments(
    udhaar_id: int,
    db: Session = Depends(get_db)
):
    return db.query(UdhaarPayment).filter(
        UdhaarPayment.udhaar_id == udhaar_id
    ).all()


# =================================================
#                      SALES APIs
# =================================================

@app.post("/api/sales", response_model=SaleResponse)
def create_sale(
    sale_data: SaleCreate,
    db: Session = Depends(get_db)
):
    total_amount = 0
    sale_items = []

    for item in sale_data.items:
        product = db.query(Product).filter(
            Product.id == item.product_id
        ).first()

        if product is None:
            raise HTTPException(
                status_code=404,
                detail=f"Product {item.product_id} not found"
            )

        if product.quantity < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Not enough stock for {product.name}"
            )

        subtotal = product.price * item.quantity
        total_amount += subtotal

        sale_items.append({
            "product": product,
            "quantity": item.quantity,
            "unit_price": product.price,
            "subtotal": subtotal
        })

    new_sale = Sale(
        customer_id=sale_data.customer_id,
        total_amount=total_amount,
        payment_method=sale_data.payment_method
    )

    db.add(new_sale)
    db.flush()

    for item in sale_items:
        product = item["product"]
        product.quantity -= item["quantity"]

        new_sale_item = SaleItem(
            sale_id=new_sale.id,
            product_id=product.id,
            quantity=item["quantity"],
            unit_price=item["unit_price"],
            subtotal=item["subtotal"]
        )

        db.add(new_sale_item)

    db.commit()
    db.refresh(new_sale)

    return new_sale


@app.get(
    "/api/sales",
    response_model=list[SaleResponse]
)
def get_sales(db: Session = Depends(get_db)):
    return db.query(Sale).order_by(
        Sale.created_at.desc()
    ).all()


@app.get(
    "/api/sales/{sale_id}/items",
    response_model=list[SaleItemResponse]
)
def get_sale_items(
    sale_id: int,
    db: Session = Depends(get_db)
):
    return db.query(SaleItem).filter(
        SaleItem.sale_id == sale_id
    ).all()


# =================================================
#                  DASHBOARD APIs
# =================================================

@app.get("/api/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):

    total_products = db.query(Product).count()

    total_customers = db.query(Customer).count()

    total_sales = db.query(
        func.coalesce(func.sum(Sale.total_amount), 0)
    ).scalar()

    low_stock = db.query(Product).filter(
        Product.quantity <= 10
    ).count()

    total_udhaar = db.query(
        func.coalesce(func.sum(Udhaar.amount), 0)
    ).scalar()

    total_units = db.query(
        func.coalesce(func.sum(Product.quantity), 0)
    ).scalar()

    inventory_value = db.query(
        func.coalesce(
            func.sum(Product.price * Product.quantity),
            0
        )
    ).scalar()

    return {
        "total_products": total_products,
        "total_customers": total_customers,
        "total_sales": total_sales,
        "low_stock": low_stock,
        "total_udhaar": total_udhaar,
        "total_units": total_units,
        "inventory_value": inventory_value
    }


@app.get("/api/dashboard/recent-sales")
def recent_sales(db: Session = Depends(get_db)):

    sales = db.query(Sale).order_by(
        Sale.created_at.desc()
    ).limit(5).all()

    result = []

    for sale in sales:
        customer_name = "Walk-in Customer"

        if sale.customer_id:
            customer = db.query(Customer).filter(
                Customer.id == sale.customer_id
            ).first()

            if customer:
                customer_name = customer.name

        result.append({
            "id": sale.id,
            "customer_name": customer_name,
            "total_amount": sale.total_amount,
            "payment_method": sale.payment_method,
            "created_at": sale.created_at
        })

    return result


# =================================================
#                  REPORTS APIs
# =================================================

@app.get("/api/reports/overview")
def reports_overview(db: Session = Depends(get_db)):

    total_sales = db.query(
        func.coalesce(func.sum(Sale.total_amount), 0)
    ).scalar()

    total_products = db.query(Product).count()

    total_customers = db.query(Customer).count()

    total_udhaar = db.query(
        func.coalesce(func.sum(Udhaar.amount), 0)
    ).scalar()

    return {
        "total_sales": total_sales,
        "total_products": total_products,
        "total_customers": total_customers,
        "total_udhaar": total_udhaar
    }


@app.get("/api/reports/sales")
def reports_sales(db: Session = Depends(get_db)):

    sales = db.query(Sale).order_by(
        Sale.created_at.desc()
    ).all()

    return [
        {
            "id": sale.id,
            "total_amount": sale.total_amount,
            "payment_method": sale.payment_method,
            "created_at": sale.created_at
        }
        for sale in sales
    ]


@app.get("/api/reports/top-products")
def reports_top_products(db: Session = Depends(get_db)):

    results = (
        db.query(
            Product.id,
            Product.name,
            func.coalesce(
                func.sum(SaleItem.quantity),
                0
            ).label("total_sold")
        )
        .outerjoin(
            SaleItem,
            Product.id == SaleItem.product_id
        )
        .group_by(Product.id)
        .order_by(func.sum(SaleItem.quantity).desc())
        .limit(5)
        .all()
    )

    return [
        {
            "id": row.id,
            "name": row.name,
            "total_sold": row.total_sold
        }
        for row in results
    ]

# =================================================
#          UDHAAR BALANCE API
# =================================================

@app.get("/api/udhaar/{udhaar_id}/balance")
def get_udhaar_balance(
    udhaar_id: int,
    db: Session = Depends(get_db)
):
    udhaar = db.query(Udhaar).filter(
        Udhaar.id == udhaar_id
    ).first()

    if udhaar is None:
        raise HTTPException(
            status_code=404,
            detail="Udhaar record not found"
        )

    total_paid = db.query(
        func.coalesce(func.sum(UdhaarPayment.amount), 0)
    ).filter(
        UdhaarPayment.udhaar_id == udhaar_id
    ).scalar()

    remaining_balance = udhaar.amount - total_paid

    return {
        "udhaar_id": udhaar.id,
        "customer_id": udhaar.customer_id,
        "total_udhaar": udhaar.amount,
        "total_paid": total_paid,
        "remaining_balance": remaining_balance
    }
