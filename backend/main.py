"""
Aegis AI - FastAPI Application Entry Point
"""
import logging
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from contextlib import asynccontextmanager

from backend.database.db import init_db
from backend.api.routes import router
from backend.api.auth_routes import router as auth_router
from backend.utils.config import UPLOAD_DIR

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle."""
    logger.info("🚀 Aegis AI Backend starting up...")
    # Ensure directories exist
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    os.makedirs("data", exist_ok=True)
    os.makedirs("models", exist_ok=True)
    # Initialize database tables
    init_db()
    logger.info("✅ Database initialized")
    try:
        import torch
        if torch.cuda.is_available():
            logger.info(f"⚡ NVIDIA GPU Detected: {torch.cuda.get_device_name(0)}")
        else:
            logger.warning("⚠️ No CUDA GPU detected, running in CPU mode.")
    except Exception as e:
        logger.warning(f"PyTorch check: {e}")
    logger.info("✅ Aegis AI ready — http://127.0.0.1:8000")
    yield
    logger.info("👋 Aegis AI Backend shutting down...")


app = FastAPI(
    title="Aegis AI – Face Analytics and Identity Verification System",
    description="Aegis AI - Face Analytics and Identity Verification System",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS — Vite frontend (5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8501",
        "http://127.0.0.1:8501",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "*",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from fastapi.responses import FileResponse

# Mount static files (uploaded images)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Mount landing page static directory if present
landing_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "landing")
if os.path.exists(landing_dir):
    app.mount("/landing-assets", StaticFiles(directory=landing_dir), name="landing-assets")

# Include API routers
app.include_router(auth_router, prefix="/api")
app.include_router(router, prefix="/api", tags=["Aegis AI"])


@app.get("/landing", tags=["Landing Page"])
@app.get("/", tags=["Landing Page"])
async def serve_landing():
    landing_path = os.path.join(landing_dir, "index.html")
    if os.path.exists(landing_path):
        return FileResponse(landing_path)
    return {
        "service": "Aegis AI Backend",
        "version": "1.0.0",
        "docs": "/docs",
        "status": "running",
    }
