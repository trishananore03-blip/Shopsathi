
from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field, ConfigDict

from backend.database import engine, Base, SessionLocal
from backend.models.product import Product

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


# Product input validation
class ProductCreate(BaseModel):
    name: str
    category: str | None = None
    price: float = Field(gt=0)
    quantity: int = Field(ge=0)


# Product response
class ProductResponse(BaseModel):
    id: int
    name: str
    category: str | None
    price: float
    quantity: int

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
    new_product = Product(
        name=product.name,
        category=product.category,
        price=product.price,
        quantity=product.quantity
    )

    db.add(new_product)
    db.commit()
    db.refresh(new_product)

    return new_product


# Get All Products API
@app.get("/api/products", response_model=list[ProductResponse])
def get_products(db: Session = Depends(get_db)):
    return db.query(Product).all()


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
        raise HTTPException(
            status_code=404,
            detail="Product not found"
        )

    existing_product.name = product.name
    existing_product.category = product.category
    existing_product.price = product.price
    existing_product.quantity = product.quantity

    db.commit()
    db.refresh(existing_product)

    return existing_product

# Delete Product API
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

    return {
        "message": "Product deleted successfully"
    }

# Low Stock Alert API
@app.get("/api/products/low-stock", response_model=list[ProductResponse])
def get_low_stock_products(db: Session = Depends(get_db)):

    low_stock_products = db.query(Product).filter(
        Product.quantity <= 10
    ).all()

    return low_stock_products
