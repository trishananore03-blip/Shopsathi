
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict

from backend.database import engine, Base, SessionLocal
from backend.models.product import Product
from backend.models.customer import Customer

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


# Product schemas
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


# Customer schemas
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


# Home API
@app.get("/")
def home():
    return {"message": "Welcome to ShopSathi!"}


# Health API
@app.get("/health")
def health_check():
    return {"status": "ShopSathi is running"}


# Add Product API
@app.post("/api/products", response_model=ProductResponse)
def add_product(product: ProductCreate, db: Session = Depends(get_db)):
    new_product = Product(**product.model_dump())
    db.add(new_product)
    db.commit()
    db.refresh(new_product)
    return new_product


# Get All Products API
@app.get("/api/products", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).all()


# Low Stock API
@app.get("/api/products/low-stock", response_model=list[ProductResponse])
def get_low_stock_products(db: Session = Depends(get_db)):
    return db.query(Product).filter(Product.quantity <= 10).all()


# Update Product API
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
        raise HTTPException(status_code=404, detail="Product not found")

    for key, value in product.model_dump().items():
        setattr(existing_product, key, value)

    db.commit()
    db.refresh(existing_product)
    return existing_product


# Delete Product API
@app.delete("/api/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db)):
    existing_product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if existing_product is None:
        raise HTTPException(status_code=404, detail="Product not found")

    db.delete(existing_product)
    db.commit()
    return {"message": "Product deleted successfully"}


# Add Customer API
@app.post("/api/customers", response_model=CustomerResponse)
def add_customer(customer: CustomerCreate, db: Session = Depends(get_db)):
    existing_customer = db.query(Customer).filter(
        Customer.phone == customer.phone
    ).first()

    if existing_customer:
        raise HTTPException(status_code=400, detail="Phone number already exists")

    new_customer = Customer(**customer.model_dump())
    db.add(new_customer)
    db.commit()
    db.refresh(new_customer)
    return new_customer


# Get All Customers API
@app.get("/api/customers", response_model=list[CustomerResponse])
def get_customers(db: Session = Depends(get_db)):
    return db.query(Customer).all()
# Update Customer API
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
        raise HTTPException(status_code=404, detail="Customer not found")

    # Check whether another customer uses this phone number
    duplicate_customer = db.query(Customer).filter(
        Customer.phone == customer.phone,
        Customer.id != customer_id
    ).first()

    if duplicate_customer:
        raise HTTPException(status_code=400, detail="Phone number already exists")

    existing_customer.name = customer.name
    existing_customer.phone = customer.phone
    existing_customer.address = customer.address

    db.commit()
    db.refresh(existing_customer)

    return existing_customer
# Delete Customer API
@app.delete("/api/customers/{customer_id}")
def delete_customer(
    customer_id: int,
    db: Session = Depends(get_db)
):
    existing_customer = db.query(Customer).filter(
        Customer.id == customer_id
    ).first()

    if existing_customer is None:
        raise HTTPException(status_code=404, detail="Customer not found")

    db.delete(existing_customer)
    db.commit()

    return {"message": "Customer deleted successfully"}