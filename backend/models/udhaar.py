
from sqlalchemy import Column, Integer, Float, String, ForeignKey, DateTime
from sqlalchemy.sql import func

from backend.database import Base


class Udhaar(Base):
    __tablename__ = "udhaar"

    id = Column(Integer, primary_key=True, index=True)

    customer_id = Column(
        Integer,
        ForeignKey("customers.id"),
        nullable=False
    )

    amount = Column(Float, nullable=False)

    description = Column(String, nullable=True)

    created_at = Column(DateTime, server_default=func.now())


class UdhaarPayment(Base):
    __tablename__ = "udhaar_payments"

    id = Column(Integer, primary_key=True, index=True)

    udhaar_id = Column(
        Integer,
        ForeignKey("udhaar.id"),
        nullable=False
    )

    amount = Column(Float, nullable=False)

    paid_at = Column(DateTime, server_default=func.now())
