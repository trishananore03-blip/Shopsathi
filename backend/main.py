
from datetime import datetime

from fastapi import FastAPI, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel, Field, ConfigDict

from backend.database import engine, Base, SessionLocal
from backend.models.product import Product
from backend.models.customer import Customer
from backend.models.udhaar import Udhaar, UdhaarPayment
from backend.models.sale import Sale, SaleItem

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

# =================================================
#                  SALES APIs
# =================================================

# 1. Create Sale / Generate Bill
@app.post("/api/sales", response_model=SaleResponse)
def create_sale(
    sale: SaleCreate,
    db: Session = Depends(get_db)
):
    try:
        # Check whether customer exists, if provided
        if sale.customer_id is not None:
            customer = db.query(Customer).filter(
                Customer.id == sale.customer_id
            ).first()

            if customer is None:
                raise HTTPException(
                    status_code=404,
                    detail="Customer not found"
                )

        # Validate payment method
        allowed_methods = ["Cash", "UPI", "Card", "Credit"]

        if sale.payment_method not in allowed_methods:
            raise HTTPException(
                status_code=400,
                detail="Invalid payment method"
            )

        # Combine quantities if the same product appears more than once
        product_quantities = {}

        for item in sale.items:
            product_quantities[item.product_id] = (
                product_quantities.get(item.product_id, 0)
                + item.quantity
            )

        # Check product availability and calculate bill
        total_amount = 0
        sale_items_data = []

        for product_id, quantity in product_quantities.items():

            product = db.query(Product).filter(
                Product.id == product_id
            ).first()

            if product is None:
                raise HTTPException(
                    status_code=404,
                    detail=f"Product ID {product_id} not found"
                )

            if product.quantity < quantity:
                raise HTTPException(
                    status_code=400,
                    detail=f"Insufficient stock for {product.name}. Available: {product.quantity}"
                )

            subtotal = product.price * quantity
            total_amount += subtotal

            sale_items_data.append({
                "product": product,
                "quantity": quantity,
                "unit_price": product.price,
                "subtotal": subtotal
            })

        # Create main sale record
        new_sale = Sale(
            customer_id=sale.customer_id,
            total_amount=total_amount,
            payment_method=sale.payment_method
        )

        db.add(new_sale)
        db.flush()

        # Save individual products and reduce inventory
        for item_data in sale_items_data:

            new_sale_item = SaleItem(
                sale_id=new_sale.id,
                product_id=item_data["product"].id,
                quantity=item_data["quantity"],
                unit_price=item_data["unit_price"],
                subtotal=item_data["subtotal"]
            )

            db.add(new_sale_item)

            item_data["product"].quantity -= item_data["quantity"]

        # Save everything together
        db.commit()
        db.refresh(new_sale)

        return new_sale

    except Exception:
        db.rollback()
        raise


# 2. Get All Sales
@app.get("/api/sales", response_model=list[SaleResponse])
def get_all_sales(db: Session = Depends(get_db)):
    return db.query(Sale).order_by(
        Sale.id.desc()
    ).all()


# 3. Get Sale Items / Bill Details
@app.get(
    "/api/sales/{sale_id}/items",
    response_model=list[SaleItemResponse]
)
def get_sale_items(
    sale_id: int,
    db: Session = Depends(get_db)
):
    existing_sale = db.query(Sale).filter(
        Sale.id == sale_id
    ).first()

    if existing_sale is None:
        raise HTTPException(
            status_code=404,
            detail="Sale not found"
        )

    return db.query(SaleItem).filter(
        SaleItem.sale_id == sale_id
    ).all()
# =================================================
#             DASHBOARD SUMMARY API
# =================================================

@app.get("/api/dashboard/summary")
def dashboard_summary(db: Session = Depends(get_db)):

    # 1. Calculate total sales
    sales = db.query(Sale).all()
    total_sales = sum(sale.total_amount for sale in sales)

    # 2. Count total products
    total_products = db.query(Product).count()

    # 3. Count total customers
    total_customers = db.query(Customer).count()

    # 4. Calculate pending Udhaar
    udhaar_records = db.query(Udhaar).all()

    total_udhaar = 0

    for record in udhaar_records:

        payments = db.query(UdhaarPayment).filter(
            UdhaarPayment.udhaar_id == record.id
        ).all()

        total_paid = sum(payment.amount for payment in payments)

        remaining = record.amount - total_paid

        total_udhaar += remaining

    # 5. Count low-stock products
    low_stock_count = db.query(Product).filter(
        Product.quantity <= 10
    ).count()

    return {
        "total_sales": total_sales,
        "total_products": total_products,
        "total_customers": total_customers,
        "pending_udhaar": total_udhaar,
        "low_stock_products": low_stock_count
    }
# =================================================
#              RECENT SALES API
# =================================================

@app.get("/api/dashboard/recent-sales", response_model=list[SaleResponse])
def dashboard_recent_sales(db: Session = Depends(get_db)):

    recent_sales = (
        db.query(Sale)
        .order_by(Sale.created_at.desc())
        .limit(5)
        .all()
    )

    return recent_sales
# =================================================
#             DASHBOARD LOW STOCK API
# =================================================

@app.get("/api/dashboard/low-stock")
def dashboard_low_stock(db: Session = Depends(get_db)):

    low_stock_products = (
        db.query(Product)
        .filter(Product.quantity <= 10)
        .all()
    )

    return low_stock_products
# =================================================
#                 SALES REPORT API
# =================================================

@app.get("/api/reports/sales")
def sales_report(db: Session = Depends(get_db)):

    sales = db.query(Sale).all()

    total_sales = sum(sale.total_amount for sale in sales)

    total_orders = len(sales)

    average_sale = (
        total_sales / total_orders
        if total_orders > 0
        else 0
    )

    return {
        "total_sales": total_sales,
        "total_orders": total_orders,
        "average_sale": round(average_sale, 2)
    }