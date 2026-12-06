
from fastapi import FastAPI

# Create FastAPI application
app = FastAPI(title="ShopSathi API")

# First API endpoint
@app.get("/")
def home():
    return {"message": "Welcome to ShopSathi!"}

# Health check API
@app.get("/health")
def health_check():
    return {"status": "ShopSathi is running"}
