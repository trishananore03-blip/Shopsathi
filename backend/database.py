
import os
import ssl

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker

DATABASE_URL = os.getenv(
    "DATABASE_URL",
    "sqlite:///./shopsathi.db"
)

connect_args = {}

if DATABASE_URL.startswith(("postgres://", "postgresql://")):
    url = make_url(DATABASE_URL)
    url = url.set(drivername="postgresql+pg8000")
    url = url.difference_update_query(["sslmode", "channel_binding"])

    DATABASE_URL = url
    connect_args = {
        "ssl_context": ssl.create_default_context()
    }

elif DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    DATABASE_URL,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

Base = declarative_base()
