
from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel, Field, ConfigDict

from backend.database import engine, Base, SessionLocal
from backend.models.product import Product
from backend.models.customer import Customer
from backend.models.udhaar import Udhaar, UdhaarPayment


app = FastAPI(title="ShopSathi API")

# Create database tables
Base.metadata.create_all(bind=engine)


# Database session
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


class ProductResponse(BaseModel):
    id: int
    name: str
    category: str | None
    price: float
    quantity: int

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


# ---------------- HOME API ----------------

@app.get("/")
def home():
    return {"message": "Welcome to ShopSathi!"}


# ---------------- HEALTH API ----------------

@app.get("/health")
def health_check():
    return {"status": "ShopSathi is running"}


# =================================================
#                 PRODUCT APIs
# =================================================

# Add Product
@app.post("/api/products", response_model=ProductResponse)
def add_product(product: ProductCreate, db: Session = Depends(get_db)):
    new_product = Product(**product.model_dump())

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


# Get All Products
@app.get("/api/products", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).all()


# Low Stock Alert
@app.get("/api/products/low-stock", response_model=list[ProductResponse])
def get_low_stock_products(db: Session = Depends(get_db)):
    return db.query(Product).filter(
        Product.quantity <= 10
    ).all()


# Update Product
@app.put("/api/products/{product_id}", response_model=ProductResponse)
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


# Delete Product
@app.delete("/api/products/{product_id}")
def delete_product(
    product_id: int,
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

    db.delete(existing_product)
    db.commit()

    return {"message": "Product deleted successfully"}


# =================================================
#                 CUSTOMER APIs
# =================================================

# Add Customer
@app.post("/api/customers", response_model=CustomerResponse)
def add_customer(
    customer: CustomerCreate,
    db: Session = Depends(get_db)
):
    existing_customer = db.query(Customer).filter(
        Customer.phone == customer.phone
    ).first()

    if existing_customer:
        raise HTTPException(
            status_code=400,
            detail="Phone number already exists"
        )

    new_customer = Customer(**customer.model_dump())

    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)

    return new_customer


# Get All Customers
@app.get("/api/customers", response_model=list[CustomerResponse])
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).all()


# Update Customer
@app.put("/api/customers/{customer_id}", response_model=CustomerResponse)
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

    duplicate_customer = db.query(Customer).filter(
        Customer.phone == customer.phone,
        Customer.id != customer_id
    ).first()

    if duplicate_customer:
        raise HTTPException(
            status_code=400,
            detail="Phone number already exists"
        )

    existing_customer.name = customer.name
    existing_customer.phone = customer.phone
    existing_customer.address = customer.address

    db.commit()
    db.refresh(existing_customer)

    return existing_customer


# Delete Customer
@app.delete("/api/customers/{customer_id}")
def delete_customer(
    customer_id: int,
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

    db.delete(existing_customer)
    db.commit()

    return {"message": "Customer deleted successfully"}


# =================================================
#                  UDHAAR APIs
# =================================================

# 1. Add Udhaar
@app.post("/api/udhaar", response_model=UdhaarResponse)
def add_udhaar(
    udhaar: UdhaarCreate,
    db: Session = Depends(get_db)
):
    # Check whether customer exists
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


# 2. Get All Udhaar Records
@app.get("/api/udhaar", response_model=list[UdhaarResponse])
def get_all_udhaar(db: Session = Depends(get_db)):
    return db.query(Udhaar).all()


# 3. Get Udhaar Records of a Particular Customer
@app.get(
    "/api/udhaar/customer/{customer_id}",
    response_model=list[UdhaarResponse]
)
def get_customer_udhaar(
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

    return db.query(Udhaar).filter(
        Udhaar.customer_id == customer_id
    ).all()


# 4. Record Udhaar Payment
@app.post(
    "/api/udhaar/{udhaar_id}/payments",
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

    # Calculate total amount already paid
    total_paid = db.query(
        func.coalesce(func.sum(UdhaarPayment.amount), 0)
    ).filter(
        UdhaarPayment.udhaar_id == udhaar_id
    ).scalar()

    remaining_balance = udhaar.amount - total_paid

    # Prevent payment greater than remaining balance
    if payment.amount > remaining_balance:
        raise HTTPException(
            status_code=400,
            detail=f"Payment exceeds remaining balance of {remaining_balance}"
        )

    new_payment = UdhaarPayment(
        udhaar_id=udhaar_id,
        amount=payment.amount
    )

    db.add(new_payment)
    db.commit()
    db.refresh(new_payment)

    return new_payment


# 5. Check Remaining Udhaar Balance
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
