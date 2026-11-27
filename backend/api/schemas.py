"""
Aegis AI - Pydantic Request/Response Schemas
"""
from pydantic import BaseModel, Field
from typing import Optional, Dict, Any, List
from datetime import datetime


# ─────────────────────────────────────────────────────────────
# Request Schemas
# ─────────────────────────────────────────────────────────────

class AnalyzeRequest(BaseModel):
    """Body for /api/analyze (age only; image sent as file upload)."""
    chronological_age: float = Field(..., ge=1, le=120, description="User's actual age in years")


# ─────────────────────────────────────────────────────────────
# Response Schemas
# ─────────────────────────────────────────────────────────────

class WrinkleScores(BaseModel):
    forehead: float = 0.0
    left_eye_corner: float = 0.0
    right_eye_corner: float = 0.0
    nasolabial_left: float = 0.0
    nasolabial_right: float = 0.0
    mouth_area: float = 0.0


class SkinTexture(BaseModel):
    left_cheek_roughness: float = 0.0
    right_cheek_roughness: float = 0.0
    overall_roughness: float = 0.0


class FacialProportions(BaseModel):
    eye_distance_ratio: float = 0.0
    face_aspect_ratio: float = 0.0
    lower_face_ratio: float = 0.0
    interpupillary_px: float = 0.0


class EyeFeatures(BaseModel):
    left_eye_openness: float = 0.0
    right_eye_openness: float = 0.0
    eye_asymmetry: float = 0.0


class SkinTone(BaseModel):
    uniformity: float = 0.0
    brightness: float = 0.0


class FacialFeaturesResponse(BaseModel):
    wrinkle_scores: WrinkleScores
    skin_texture: SkinTexture
    facial_proportions: FacialProportions
    eye_features: EyeFeatures
    symmetry_score: float = 0.0
    skin_tone: SkinTone
    overall_wrinkle_index: float = 0.0


class AccelerationZone(BaseModel):
    label: str
    range: List[float]
    color: str


class GaugeData(BaseModel):
    raw_score: float
    clamped_score: float
    gauge_value: float
    min: int
    max: int
    zones: List[AccelerationZone]


class AccelerationResult(BaseModel):
    score: float
    status: str
    emoji: str
    color: str
    interpretation: str
    severity: Optional[str] = None
    percentile: int
    health_tips: List[str]
    biological_age: float
    chronological_age: float
    gauge_data: Optional[GaugeData] = None


class AgePredictionResult(BaseModel):
    biological_age: float
    confidence: float
    age_range_low: float
    age_range_high: float
    model_used: str


class AnalyzeResponse(BaseModel):
    success: bool
    session_id: str
    message: str
    face_detected: bool
    age_prediction: Optional[AgePredictionResult] = None
    acceleration: Optional[AccelerationResult] = None
    facial_features: Optional[Dict[str, Any]] = None
    image_filename: str = ""


class HistoryItem(BaseModel):
    id: int
    session_id: str
    chronological_age: float
    biological_age: Optional[float]
    age_acceleration: Optional[float]
    acceleration_status: Optional[str]
    created_at: str


class HistoryResponse(BaseModel):
    total: int
    items: List[HistoryItem]


class HealthResponse(BaseModel):
    status: str
    version: str
    model_loaded: bool


# ─────────────────────────────────────────────────────────────
# Face Recognition Schemas
# ─────────────────────────────────────────────────────────────

class EnrollResponse(BaseModel):
    """Response for POST /api/recognition/enroll"""
    success: bool
    user_id: str
    name: str
    age_at_enrollment: Optional[float]
    message: str


class VerifyResponse(BaseModel):
    """Response for POST /api/recognition/verify"""
    match_found: bool
    confidence: float                        # 0.0 – 100.0 %
    similarity_score: float                  # raw cosine similarity
    matched_user_id: Optional[str] = None
    matched_name: Optional[str] = None
    matched_age_at_enrollment: Optional[float] = None
    matched_enrolled_at: Optional[str] = None
    message: str


class EnrolledFaceItem(BaseModel):
    """Single record in the enrolled-faces list."""
    id: int
    user_id: str
    name: str
    age_at_enrollment: Optional[float]
    enrolled_at: str


class EnrolledListResponse(BaseModel):
    """Response for GET /api/recognition/enrolled"""
    total: int
    items: List[EnrolledFaceItem]


class ProgressionImages(BaseModel):
    session_id: str
    progressions: Dict[str, str]  # "5yr" -> base64 image string
    current_age: float
    status: str
    model_used: Optional[str] = None


# ─────────────────────────────────────────────────────────────
# Auth Schemas
# ─────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=64)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="operator")


class UserPublic(BaseModel):
    id: int
    username: str
    role: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic
