"""
Aegis AI - Configuration Settings
"""
import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from .env file
load_dotenv()

# Base project directory
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# API Configuration
HF_API_TOKEN = os.getenv("HF_API_TOKEN", "")
BACKEND_URL = os.getenv("BACKEND_URL", "http://127.0.0.1:8000")

# Database
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/data/aegis.db")

# InsightFace model pack used for both age estimation and face recognition.
# buffalo_l bundles detection + recognition + genderage (age) in one download.
INSIGHTFACE_PACK = os.getenv("INSIGHTFACE_PACK", "buffalo_l")

# Upload Directory
UPLOAD_DIR = BASE_DIR / os.getenv("UPLOAD_DIR", "data/uploads")
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Image settings
MAX_IMAGE_SIZE_MB = int(os.getenv("MAX_IMAGE_SIZE_MB", 10))
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

# Face progression steps in years from current age
AGE_STEPS = [5, 10, 20, 30]

# Auth (local JWT)
JWT_SECRET = os.getenv("AEGIS_JWT_SECRET", "aegis-dev-secret-change-me-32b!")
JWT_ALGORITHM = os.getenv("AEGIS_JWT_ALGORITHM", "HS256")
JWT_EXPIRE_HOURS = int(os.getenv("AEGIS_JWT_EXPIRE_HOURS", "72"))
ADMIN_USERNAME = os.getenv("AEGIS_ADMIN_USERNAME", "admin")
ADMIN_PASSWORD = os.getenv("AEGIS_ADMIN_PASSWORD", "vitaledge")
