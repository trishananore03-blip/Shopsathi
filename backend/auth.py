
import os
from datetime import datetime, timedelta, timezone

import jwt
from pwdlib import PasswordHash
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, Field, field_validator
from sqlalchemy.orm import Session

from backend.database import SessionLocal
from backend.models.user import User


# --------------------------------------------------
# CONFIGURATION
# --------------------------------------------------

SECRET_KEY = os.getenv("SHOPSATHI_SECRET_KEY")

if not SECRET_KEY:
    raise RuntimeError(
        "SHOPSATHI_SECRET_KEY environment variable is not set."
    )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

password_hash = PasswordHash.recommended()
security = HTTPBearer()


# --------------------------------------------------
# DATABASE CONNECTION
# --------------------------------------------------

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# --------------------------------------------------
# REQUEST SCHEMAS
# --------------------------------------------------

class RegisterRequest(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)

    @field_validator("email")
    @classmethod
    def normalize_email(cls, value):
        value = value.strip().lower()

        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address.")

        return value


class LoginRequest(BaseModel):
    email: str
    password: str


class ChangeEmailRequest(BaseModel):
    current_password: str
    new_email: str = Field(min_length=5, max_length=254)

    @field_validator("new_email")
    @classmethod
    def normalize_email(cls, value):
        value = value.strip().lower()

        if "@" not in value or "." not in value.split("@")[-1]:
            raise ValueError("Enter a valid email address.")

        return value


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)


# --------------------------------------------------
# PASSWORD AND TOKEN HELPERS
# --------------------------------------------------

def create_access_token(user):
    expires_at = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user.id),
        "ver": user.token_version,
        "exp": expires_at
    }

    return jwt.encode(payload, SECRET_KEY, algorithm=ALGORITHM)


def verify_password(plain_password, hashed_password):
    return password_hash.verify(plain_password, hashed_password)


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db)
):
    unauthorized = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired login session.",
        headers={"WWW-Authenticate": "Bearer"}
    )

    try:
        payload = jwt.decode(
            credentials.credentials,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = int(payload.get("sub"))
        token_version = payload.get("ver")

    except (jwt.InvalidTokenError, TypeError, ValueError):
        raise unauthorized

    user = db.query(User).filter(User.id == user_id).first()

    if not user or token_version != user.token_version:
        raise unauthorized

    return user


# --------------------------------------------------
# FIRST-TIME OWNER REGISTRATION
# --------------------------------------------------

@router.post("/register")
def register_owner(data: RegisterRequest, db: Session = Depends(get_db)):

    existing_owner = db.query(User).first()

    if existing_owner:
        raise HTTPException(
            status_code=403,
            detail="Owner account already exists. Please login."
        )

    hashed_password = password_hash.hash(data.password)

    owner = User(
        email=data.email,
        hashed_password=hashed_password
    )

    db.add(owner)
    db.commit()
    db.refresh(owner)

    token = create_access_token(owner)

    return {
        "message": "Owner account created successfully.",
        "access_token": token,
        "token_type": "bearer",
        "owner": {
            "id": owner.id,
            "email": owner.email
        }
    }


# --------------------------------------------------
# OWNER LOGIN
# --------------------------------------------------

@router.post("/login")
def login_owner(data: LoginRequest, db: Session = Depends(get_db)):

    email = data.email.strip().lower()

    owner = db.query(User).filter(User.email == email).first()

    if not owner or not verify_password(
        data.password,
        owner.hashed_password
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password."
        )

    token = create_access_token(owner)

    return {
        "message": "Login successful.",
        "access_token": token,
        "token_type": "bearer",
        "owner": {
            "id": owner.id,
            "email": owner.email
        }
    }


# --------------------------------------------------
# GET LOGGED-IN OWNER DETAILS
# --------------------------------------------------

@router.get("/me")
def get_owner_details(
    owner: User = Depends(get_current_user)
):
    return {
        "id": owner.id,
        "email": owner.email
    }


# --------------------------------------------------
# CHANGE EMAIL
# --------------------------------------------------

@router.put("/change-email")
def change_email(
    data: ChangeEmailRequest,
    owner: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    if not verify_password(
        data.current_password,
        owner.hashed_password
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect."
        )

    existing_email = db.query(User).filter(
        User.email == data.new_email,
        User.id != owner.id
    ).first()

    if existing_email:
        raise HTTPException(
            status_code=409,
            detail="This email is already registered."
        )

    owner.email = data.new_email
    owner.token_version += 1

    db.commit()

    return {
        "message": "Email changed successfully. Please login again."
    }


# --------------------------------------------------
# CHANGE PASSWORD
# --------------------------------------------------

@router.put("/change-password")
def change_password(
    data: ChangePasswordRequest,
    owner: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):

    if not verify_password(
        data.current_password,
        owner.hashed_password
    ):
        raise HTTPException(
            status_code=400,
            detail="Current password is incorrect."
        )

    if data.current_password == data.new_password:
        raise HTTPException(
            status_code=400,
            detail="New password must be different from current password."
        )

    owner.hashed_password = password_hash.hash(data.new_password)

    # Invalidate existing login tokens.
    owner.token_version += 1

    db.commit()

    return {
        "message": "Password changed successfully. Please login again."
    }
