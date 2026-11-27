"""
Aegis AI - Database Setup (SQLAlchemy + SQLite)
"""
from sqlalchemy import create_engine, text
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from backend.utils.config import DATABASE_URL
import os

# Ensure data directory exists
os.makedirs("data", exist_ok=True)

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False}  # Required for SQLite
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


def get_db():
    """Dependency to get DB session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """Create all tables and auto-migrate missing columns for SQLite."""
    from backend.database import models  # noqa: F401
    Base.metadata.create_all(bind=engine)

    # SQLite migration: automatically ensure all progression columns exist
    with engine.connect() as conn:
        try:
            result = conn.execute(text("PRAGMA table_info(analyses)"))
            existing_cols = {row[1] for row in result.fetchall()}
            for col in ["progression_5yr", "progression_10yr", "progression_20yr", "progression_30yr"]:
                if col not in existing_cols:
                    conn.execute(text(f"ALTER TABLE analyses ADD COLUMN {col} VARCHAR(500)"))
                    conn.commit()
        except Exception:
            pass

    _seed_default_admin()


def _seed_default_admin():
    """Create or refresh the default local admin account."""
    from backend.api.auth import hash_password
    from backend.database.models import User
    from backend.utils.config import ADMIN_PASSWORD, ADMIN_USERNAME

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == ADMIN_USERNAME).first()
        password_hash = hash_password(ADMIN_PASSWORD)
        if user is None:
            db.add(
                User(
                    username=ADMIN_USERNAME,
                    password_hash=password_hash,
                    role="admin",
                    is_active=1,
                )
            )
        else:
            # Keep local demo password in sync with config (VitalEdge default).
            user.password_hash = password_hash
            user.role = "admin"
            user.is_active = 1
        db.commit()
    finally:
        db.close()
