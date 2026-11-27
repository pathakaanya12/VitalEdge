"""
Aegis AI - FastAPI Route Definitions
POST /api/analyze                  → Full analysis pipeline
GET  /api/history                  → Past analyses from DB
GET  /api/health                   → Health check
POST /api/recognition/enroll       → Enroll a face for age-invariant recognition
POST /api/recognition/verify       → Verify identity against enrolled faces
GET  /api/recognition/enrolled     → List all enrolled users
"""
import os
import base64
import uuid
import json
import logging
import cv2
import numpy as np
from pathlib import Path
from fastapi import APIRouter, File, UploadFile, Form, Depends, HTTPException, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from backend.database.db import get_db
from backend.database.models import Analysis, EnrolledFace, User
from backend.core.face_detection import FaceDetector
from backend.core.feature_extraction import FeatureExtractor
from backend.core.age_predictor import BiologicalAgePredictor
from backend.core.age_acceleration import calculate_acceleration, get_acceleration_gauge_data
from backend.core.face_recognition import ArcFaceRecognizer, DEFAULT_THRESHOLD
from backend.utils.config import UPLOAD_DIR, ALLOWED_EXTENSIONS
from backend.utils.image_utils import image_to_base64, pil_to_base64
from backend.api.auth import get_current_user
from backend.api.schemas import (
    ProgressionImages,
    AnalyzeResponse,
    AgePredictionResult,
    AccelerationResult,
    GaugeData,
    AccelerationZone,
    HistoryResponse,
    HistoryItem,
    HealthResponse,
    EnrollResponse,
    VerifyResponse,
    EnrolledFaceItem,
    EnrolledListResponse,
)

logger = logging.getLogger(__name__)
router = APIRouter()

# ─── Singleton model instances (loaded once at startup) ───────
_face_detector: FaceDetector = None
_feature_extractor: FeatureExtractor = None
_age_predictor: BiologicalAgePredictor = None
_arcface_recognizer: ArcFaceRecognizer = None


def get_face_detector() -> FaceDetector:
    global _face_detector
    if _face_detector is None:
        _face_detector = FaceDetector()
    return _face_detector


def get_feature_extractor() -> FeatureExtractor:
    global _feature_extractor
    if _feature_extractor is None:
        _feature_extractor = FeatureExtractor()
    return _feature_extractor


def get_age_predictor() -> BiologicalAgePredictor:
    global _age_predictor
    if _age_predictor is None:
        _age_predictor = BiologicalAgePredictor()
    return _age_predictor




def get_arcface_recognizer() -> ArcFaceRecognizer:
    global _arcface_recognizer
    if _arcface_recognizer is None:
        _arcface_recognizer = ArcFaceRecognizer()
    return _arcface_recognizer


# ─── Helpers ──────────────────────────────────────────────────


from backend.core.face_progression import FaceProgressionGenerator

_face_progression_gen = None

def get_progression_generator() -> FaceProgressionGenerator:
    global _face_progression_gen
    if _face_progression_gen is None:
        _face_progression_gen = FaceProgressionGenerator()
    return _face_progression_gen

def _validate_extension(filename: str):
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid file type '{ext}'. Allowed: {ALLOWED_EXTENSIONS}",
        )


def _save_upload(file_bytes: bytes, filename: str, session_id: str) -> str:
    """Save uploaded image to disk."""
    session_dir = UPLOAD_DIR / session_id
    session_dir.mkdir(parents=True, exist_ok=True)
    save_path = session_dir / filename
    with open(save_path, "wb") as f:
        f.write(file_bytes)
    return str(save_path)


# ─── Routes ───────────────────────────────────────────────────

@router.get("/health", response_model=HealthResponse)
async def health_check():
    """Health check endpoint."""
    predictor = get_age_predictor()
    return HealthResponse(
        status="ok",
        version="1.0.0",
        model_loaded=predictor.model_loaded,
    )


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_face(
    file: UploadFile = File(..., description="Facial photograph"),
    chronological_age: float = Form(..., ge=1, le=120, description="Actual age in years"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """
    Full pipeline:
    1. Save uploaded image
    2. Detect face with MediaPipe
    3. Extract facial features
    4. Predict biological age with EfficientNet-B0
    5. Calculate age acceleration
    6. Store result in SQLite
    7. Return full analysis
    """
    session_id = str(uuid.uuid4())

    # ── 1. Validate & save ──
    _validate_extension(file.filename)
    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File size exceeds 10MB limit")

    img_path = _save_upload(file_bytes, file.filename, session_id)

    # ── 2. Load image ──
    img_array = np.frombuffer(file_bytes, np.uint8)
    img_bgr = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise HTTPException(status_code=422, detail="Could not decode image. Please upload a valid photo.")

    # ── 3. Face Detection ──
    detector = get_face_detector()
    detection = detector.detect_face(img_bgr)

    if not detection["detected"]:
        return AnalyzeResponse(
            success=False,
            session_id=session_id,
            message="No face detected in the uploaded image. Please upload a clear frontal photo.",
            face_detected=False,
            image_filename=file.filename,
        )

    # ── 5. Feature Extraction ──
    extractor = get_feature_extractor()
    features = extractor.extract_all_features(img_bgr, detection["landmarks"], detection["bbox"])

    # ── 6. Biological Age Prediction (from the photo; NOT anchored to typed age) ──
    predictor = get_age_predictor()
    pred_result = predictor.predict_age_with_confidence(img_bgr, features, chronological_age)
    if not pred_result.get("available"):
        return AnalyzeResponse(
            success=False,
            session_id=session_id,
            message=pred_result.get("reason", "Could not estimate biological age from this photo."),
            face_detected=True,
            facial_features=features,
            image_filename=file.filename,
        )

    # ── 7. Age Acceleration ──
    accel = calculate_acceleration(pred_result["biological_age"], chronological_age)
    gauge = get_acceleration_gauge_data(accel["score"])

    # ── 8. Save to DB ──
    analysis = Analysis(
        session_id=session_id,
        image_filename=file.filename,
        image_path=img_path,
        chronological_age=chronological_age,
        biological_age=pred_result["biological_age"],
        age_acceleration=accel["score"],
        acceleration_status=accel["status"],
        facial_features=json.dumps(features),
    )
    db.add(analysis)
    db.commit()
    db.refresh(analysis)

    # ── 9. Build response ──
    age_pred_resp = AgePredictionResult(**pred_result)

    gauge_zones = [AccelerationZone(**z) for z in gauge["zones"]]
    gauge_data = GaugeData(
        raw_score=gauge["raw_score"],
        clamped_score=gauge["clamped_score"],
        gauge_value=gauge["gauge_value"],
        min=gauge["min"],
        max=gauge["max"],
        zones=gauge_zones,
    )

    accel_resp = AccelerationResult(
        score=accel["score"],
        status=accel["status"],
        emoji=accel["emoji"],
        color=accel["color"],
        interpretation=accel["interpretation"],
        severity=accel.get("severity"),
        percentile=accel["percentile"],
        health_tips=accel["health_tips"],
        biological_age=accel["biological_age"],
        chronological_age=accel["chronological_age"],
        gauge_data=gauge_data,
    )

    return AnalyzeResponse(
        success=True,
        session_id=session_id,
        message="Analysis complete!",
        face_detected=True,
        age_prediction=age_pred_resp,
        acceleration=accel_resp,
        facial_features=features,
        image_filename=file.filename,
    )





@router.get("/progression/{session_id}", response_model=ProgressionImages)
async def generate_progression(
    session_id: str,
    model: str = "opencv",
    facial_hair: str = "natural",
    db: Session = Depends(get_db),
    generator: FaceProgressionGenerator = Depends(get_progression_generator),
    detector: FaceDetector = Depends(get_face_detector),
    _user: User = Depends(get_current_user),
):
    """
    Generate future face images (+5, +10, +20, +30 yrs).
    Supports 'openvino', 'local_sd', 'hf_api', 'ipcgans', 'opencv', etc.
    """
    analysis = db.query(Analysis).filter(Analysis.session_id == session_id).first()
    if not analysis:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Analysis session '{session_id}' not found.",
        )

    img_bgr = cv2.imread(analysis.image_path)
    if img_bgr is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Original image file not found on disk.",
        )

    face_result = detector.detect_face(img_bgr)
    is_detected = face_result.get("detected", False) or face_result.get("face_detected", False)
    landmarks = face_result.get("landmarks") if is_detected else None
    bbox = face_result.get("bbox") if is_detected else None

    # Use chronological age for progression targets so +30 on a 28yo → 58,
    # not biological_age+30 (was producing confusing 71y labels/prompts).
    current_age = analysis.chronological_age or analysis.biological_age

    prog_results = generator.generate_progressions(
        img_bgr=img_bgr,
        current_age=current_age,
        session_id=session_id,
        landmarks=landmarks,
        bbox=bbox,
        model_choice=model,
        facial_hair=facial_hair,
    )

    prog_b64 = {}
    for years, file_path in prog_results.items():
        if file_path and os.path.exists(file_path):
            with open(file_path, "rb") as f:
                b64 = base64.b64encode(f.read()).decode("utf-8")
                mime = "image/png" if file_path.lower().endswith(".png") else "image/jpeg"
                prog_b64[f"{years}yr"] = f"data:{mime};base64,{b64}"
            # Baseline crop is UI-only (no DB column for 0yr)
            if int(years) != 0:
                setattr(analysis, f"progression_{years}yr", file_path)

    db.commit()

    return ProgressionImages(
        session_id=session_id,
        progressions=prog_b64,
        current_age=current_age,
        status="success",
        model_used=generator.last_method_used,
    )

@router.get("/history", response_model=HistoryResponse)
async def get_history(
    limit: int = 20,
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """Return recent analysis history from database."""
    records = (
        db.query(Analysis)
        .order_by(Analysis.created_at.desc())
        .limit(limit)
        .all()
    )
    items = [
        HistoryItem(
            id=r.id,
            session_id=r.session_id,
            chronological_age=r.chronological_age,
            biological_age=r.biological_age,
            age_acceleration=r.age_acceleration,
            acceleration_status=r.acceleration_status,
            created_at=str(r.created_at),
        )
        for r in records
    ]
    return HistoryResponse(total=len(items), items=items)


@router.get("/image/{session_id}")
async def get_original_image(session_id: str, db: Session = Depends(get_db)):
    """Serve the original uploaded image."""
    record = db.query(Analysis).filter(Analysis.session_id == session_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Session not found")
    if not Path(record.image_path).exists():
        raise HTTPException(status_code=404, detail="Image file not found")
    return FileResponse(record.image_path)


@router.get("/progression/image/{session_id}/{years}")
async def get_progression_image(session_id: str, years: str, db: Session = Depends(get_db)):
    """Serve a generated progression image for a given session and year increment (+5, +10, etc.)."""
    clean_years = years.lower().replace("yr", "").replace("+", "").replace("years", "").strip()
    col_name = f"progression_{clean_years}yr"
    record = db.query(Analysis).filter(Analysis.session_id == session_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Session not found")
    img_path = getattr(record, col_name, None)
    if not img_path or not Path(img_path).exists():
        default_path = Path(UPLOAD_DIR) / "progressions" / session_id / f"progression_{clean_years}yr.png"
        if default_path.exists():
            return FileResponse(str(default_path), media_type="image/png")
        raise HTTPException(status_code=404, detail=f"Progression image for +{clean_years}yr not found")
    media_type = "image/png" if str(img_path).lower().endswith(".png") else "image/jpeg"
    return FileResponse(str(img_path), media_type=media_type)


@router.get("/progression/image/{session_id}/{years}")
async def get_progression_image(session_id: str, years: str, db: Session = Depends(get_db)):
    """Serve a generated progression image for a given session and year increment (+5, +10, etc.)."""
    clean_years = years.lower().replace("yr", "").replace("+", "").replace("years", "").strip()
    col_name = f"progression_{clean_years}yr"
    record = db.query(Analysis).filter(Analysis.session_id == session_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Session not found")
    img_path = getattr(record, col_name, None)
    if not img_path or not Path(img_path).exists():
        default_path = Path(UPLOAD_DIR) / "progressions" / session_id / f"progression_{clean_years}yr.png"
        if default_path.exists():
            return FileResponse(str(default_path), media_type="image/png")
        raise HTTPException(status_code=404, detail=f"Progression image for +{clean_years}yr not found")
    media_type = "image/png" if str(img_path).lower().endswith(".png") else "image/jpeg"
    return FileResponse(str(img_path), media_type=media_type)


# ─── Age-Invariant Face Recognition Routes ────────────────────

@router.post("/recognition/enroll", response_model=EnrollResponse)
async def enroll_face(
    file: UploadFile = File(..., description="Enrollment facial photograph"),
    name: str = Form(..., min_length=1, max_length=200, description="Full name of the person"),
    age: float = Form(..., ge=1, le=120, description="Current age at enrollment"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """
    Enroll a face into the recognition database.
    Steps:
      1. Validate & save the enrollment image
      2. Detect face with MediaPipe
      3. Extract ArcFace embedding
      4. Store User ID, name, age, image path, and embedding in SQLite
    """
    _validate_extension(file.filename)
    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File size exceeds 10MB limit")

    user_id = str(uuid.uuid4())
    img_path = _save_upload(file_bytes, file.filename, f"enroll_{user_id}")

    # Decode image
    img_array = np.frombuffer(file_bytes, np.uint8)
    img_bgr = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise HTTPException(status_code=422, detail="Could not decode image. Please upload a valid photo.")

    # Detect face for bbox hint
    detector = get_face_detector()
    detection = detector.detect_face(img_bgr)
    if not detection["detected"]:
        raise HTTPException(
            status_code=422,
            detail="No face detected in the enrollment image. Please upload a clear frontal photo.",
        )

    # Extract ArcFace embedding
    recognizer = get_arcface_recognizer()
    if not recognizer.model_loaded:
        raise HTTPException(
            status_code=503,
            detail="Face recognition model is unavailable on the server. "
                   "Ensure the InsightFace model pack is installed/downloaded.",
        )
    embedding = recognizer.get_embedding(img_bgr, bbox=detection.get("bbox"))
    if embedding is None:
        raise HTTPException(
            status_code=422,
            detail="Could not extract face embedding. Please upload a clearer, well-lit photo.",
        )

    # Check for duplicate identities against existing records in SQLite database
    enrolled_rows = db.query(EnrolledFace).all()
    for row in enrolled_rows:
        try:
            stored_emb = recognizer.str_to_embedding(row.embedding)
            similarity = recognizer.cosine_similarity(embedding, stored_emb)
            if similarity >= DEFAULT_THRESHOLD:
                # Duplicate face found!
                raise HTTPException(
                    status_code=400,
                    detail=f"This person is already enrolled in the database as '{row.name}' (User ID: {row.user_id}) with a similarity of {similarity:.2f}."
                )
        except HTTPException:
            raise
        except Exception as exc:
            logger.warning("Error comparing during duplicate check for user %s: %s", row.user_id, exc)
            continue

    # Persist to DB
    enrolled = EnrolledFace(
        user_id=user_id,
        name=name.strip(),
        image_path=img_path,
        embedding=recognizer.embedding_to_str(embedding),
        age_at_enrollment=age,
    )
    db.add(enrolled)
    db.commit()
    db.refresh(enrolled)

    logger.info(f"✅ Enrolled face: {name} (ID={user_id})")
    return EnrollResponse(
        success=True,
        user_id=user_id,
        name=name.strip(),
        age_at_enrollment=age,
        message=f"Face enrolled successfully for '{name}'.",
    )


@router.post("/recognition/verify", response_model=VerifyResponse)
async def verify_face(
    file: UploadFile = File(..., description="Current facial photograph to verify"),
    threshold: float = Form(DEFAULT_THRESHOLD, ge=0.0, le=1.0, description="Cosine similarity threshold"),
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """
    Verify a face against all enrolled identities.
    Steps:
      1. Detect face & extract ArcFace embedding from query image
      2. Load all enrolled embeddings from DB
      3. Compute Cosine Similarity → find best match
      4. Return Match/No-Match with confidence score
    """
    _validate_extension(file.filename)
    file_bytes = await file.read()
    if len(file_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File size exceeds 10MB limit")

    img_array = np.frombuffer(file_bytes, np.uint8)
    img_bgr = cv2.imdecode(img_array, cv2.IMREAD_COLOR)
    if img_bgr is None:
        raise HTTPException(status_code=422, detail="Could not decode image.")

    # Face detection
    detector = get_face_detector()
    detection = detector.detect_face(img_bgr)
    if not detection["detected"]:
        return VerifyResponse(
            match_found=False,
            confidence=0.0,
            similarity_score=0.0,
            message="No face detected in the uploaded image. Please upload a clear frontal photo.",
        )

    # Extract embedding
    recognizer = get_arcface_recognizer()
    if not recognizer.model_loaded:
        return VerifyResponse(
            match_found=False,
            confidence=0.0,
            similarity_score=0.0,
            message="Face recognition model is unavailable on the server.",
        )
    query_emb = recognizer.get_embedding(img_bgr, bbox=detection.get("bbox"))
    if query_emb is None:
        return VerifyResponse(
            match_found=False,
            confidence=0.0,
            similarity_score=0.0,
            message="Could not extract face embedding from the uploaded image.",
        )

    # Load enrolled faces from DB
    enrolled_rows = db.query(EnrolledFace).all()
    if not enrolled_rows:
        return VerifyResponse(
            match_found=False,
            confidence=0.0,
            similarity_score=0.0,
            message="No enrolled faces found. Please enroll at least one person first.",
        )

    enrolled_list = [
        {
            "user_id": r.user_id,
            "name": r.name,
            "age_at_enrollment": r.age_at_enrollment,
            "enrolled_at": str(r.enrolled_at),
            "embedding": r.embedding,
        }
        for r in enrolled_rows
    ]

    # Find best match
    match = recognizer.find_best_match(query_emb, enrolled_list, threshold=threshold)

    if match:
        logger.info(f"✅ Identity match found: {match['name']} (confidence={match['confidence']}%)")
        return VerifyResponse(
            match_found=True,
            confidence=match["confidence"],
            similarity_score=match["similarity"],
            matched_user_id=match["user_id"],
            matched_name=match["name"],
            matched_age_at_enrollment=match["age_at_enrollment"],
            matched_enrolled_at=match.get("enrolled_at"),
            message=f"Identity match found — {match['name']} ({match['confidence']}% confidence).",
        )
    else:
        logger.info("❌ No identity match found.")
        return VerifyResponse(
            match_found=False,
            confidence=0.0,
            similarity_score=0.0,
            message="No matching identity found in the database.",
        )


@router.get("/recognition/enrolled", response_model=EnrolledListResponse)
async def list_enrolled(
    db: Session = Depends(get_db),
    _user: User = Depends(get_current_user),
):
    """List all enrolled faces in the recognition database."""
    rows = db.query(EnrolledFace).order_by(EnrolledFace.enrolled_at.desc()).all()
    items = [
        EnrolledFaceItem(
            id=r.id,
            user_id=r.user_id,
            name=r.name,
            age_at_enrollment=r.age_at_enrollment,
            enrolled_at=str(r.enrolled_at),
        )
        for r in rows
    ]
    return EnrolledListResponse(total=len(items), items=items)
