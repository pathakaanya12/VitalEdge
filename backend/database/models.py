"""
Aegis AI - SQLAlchemy ORM Models
"""
from sqlalchemy import Column, Integer, Float, String, DateTime, Text
from sqlalchemy.sql import func
from backend.database.db import Base


class Analysis(Base):
    """Stores each facial analysis session."""
    __tablename__ = "analyses"

    id = Column(Integer, primary_key=True, index=True)
    session_id = Column(String(64), unique=True, index=True, nullable=False)
    image_filename = Column(String(255), nullable=False)
    image_path = Column(String(512), nullable=False)
    chronological_age = Column(Float, nullable=False)
    biological_age = Column(Float, nullable=True)
    age_acceleration = Column(Float, nullable=True)
    acceleration_status = Column(String(50), nullable=True)  # Accelerated / Normal / Decelerated

    # Facial feature metrics (JSON-serialized string)
    facial_features = Column(Text, nullable=True)

    # Future face image paths (comma-separated or single)
    progression_5yr = Column(String(512), nullable=True)
    progression_10yr = Column(String(512), nullable=True)
    progression_20yr = Column(String(512), nullable=True)
    progression_30yr = Column(String(512), nullable=True)

    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())

    def to_dict(self):
        return {
            "id": self.id,
            "session_id": self.session_id,
            "image_filename": self.image_filename,
            "chronological_age": self.chronological_age,
            "biological_age": self.biological_age,
            "age_acceleration": self.age_acceleration,
            "acceleration_status": self.acceleration_status,
            "facial_features": self.facial_features,
            "progression_5yr": self.progression_5yr,
            "progression_10yr": self.progression_10yr,
            "progression_20yr": self.progression_20yr,
            "progression_30yr": self.progression_30yr,
            "created_at": str(self.created_at),
        }


class User(Base):
    """Local operator accounts for Studio access."""
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(64), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(32), nullable=False, default="operator")  # admin | operator
    is_active = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_public(self):
        return {
            "id": self.id,
            "username": self.username,
            "role": self.role,
        }


class EnrolledFace(Base):
    """Stores enrolled faces for age-invariant face recognition."""
    __tablename__ = "enrolled_faces"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(255), nullable=False)
    image_path = Column(String(512), nullable=False)

    # ArcFace 512-dim embedding stored as base64-encoded numpy float32 bytes
    embedding = Column(Text, nullable=False)

    age_at_enrollment = Column(Float, nullable=True)
    enrolled_at = Column(DateTime(timezone=True), server_default=func.now())

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "name": self.name,
            "image_path": self.image_path,
            "age_at_enrollment": self.age_at_enrollment,
            "enrolled_at": str(self.enrolled_at),
        }
