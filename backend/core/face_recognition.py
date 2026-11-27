"""
Aegis AI - Age-Invariant Face Recognition Core

Uses the shared InsightFace ArcFace model (buffalo_l) to extract 512-dim face
embeddings and Cosine Similarity for identity matching across age gaps.

HONESTY FIXES vs the previous version:
  * No silent fallback. If the ArcFace model is unavailable, `get_embedding`
    returns None — callers must surface a clear error rather than matching on a
    fake (flattened-pixel) "embedding" that is not age-invariant.
  * Correct colour order. InsightFace expects BGR; the old code passed RGB,
    degrading accuracy.
  * Honest confidence. Confidence is the cosine similarity as a percentage
    (monotonic, not inflated) instead of the old (sim+1)/2 mapping that showed a
    borderline 0.40 match as "70%".
"""
import base64
import logging
from typing import Any, Dict, List, Optional

import numpy as np

from backend.core.insight_models import get_faces, insightface_available

logger = logging.getLogger(__name__)

# Default cosine-similarity threshold for a positive identity match.
# ArcFace: same person ≈ 0.40-0.80, different person ≈ < 0.25.
DEFAULT_THRESHOLD = 0.40


class ArcFaceRecognizer:
    """Age-invariant face recognition using the shared InsightFace ArcFace model."""

    def __init__(self):
        self.model_loaded = insightface_available()
        if self.model_loaded:
            logger.info("ArcFaceRecognizer ready (shared InsightFace app).")
        else:
            logger.warning(
                "ArcFaceRecognizer: model unavailable; enroll/verify will return "
                "a clear error instead of using a fake embedding."
            )

    # ── Embedding Extraction ─────────────────────────────────────

    def get_embedding(
        self,
        img_bgr: np.ndarray,
        bbox: Optional[Dict] = None,  # noqa: ARG002 - InsightFace detects/aligns itself
    ) -> Optional[np.ndarray]:
        """
        Extract a 512-dim L2-normalised ArcFace embedding from a BGR image.

        Returns the embedding, or None if the model is unavailable or no face is
        found. NEVER returns a fabricated embedding.
        """
        if not insightface_available():
            return None
        faces = get_faces(img_bgr)  # BGR in, per InsightFace convention
        if not faces:
            logger.warning("ArcFace: no face detected in image.")
            return None
        return faces[0].normed_embedding.astype(np.float32)

    # ── Similarity ───────────────────────────────────────────────

    @staticmethod
    def cosine_similarity(emb1: np.ndarray, emb2: np.ndarray) -> float:
        """Cosine similarity between two embeddings (both should be L2-normalised)."""
        emb1 = emb1.astype(np.float64)
        emb2 = emb2.astype(np.float64)
        norm1 = np.linalg.norm(emb1)
        norm2 = np.linalg.norm(emb2)
        if norm1 == 0 or norm2 == 0:
            return 0.0
        return float(np.dot(emb1 / norm1, emb2 / norm2))

    @staticmethod
    def similarity_to_confidence(similarity: float) -> float:
        """
        Map cosine similarity → confidence percentage, honestly and monotonically.

        Confidence is simply the (clamped) cosine similarity as a percentage, so a
        borderline 0.40 match reads as 40% — not an inflated 70%.
        """
        return round(max(0.0, min(1.0, similarity)) * 100.0, 2)

    def find_best_match(
        self,
        query_embedding: np.ndarray,
        enrolled_records: List[Dict[str, Any]],
        threshold: float = DEFAULT_THRESHOLD,
    ) -> Optional[Dict[str, Any]]:
        """
        Compare a query embedding against all enrolled embeddings.
        Returns match details if the best similarity meets `threshold`, else None.
        """
        best_similarity = -1.0
        best_record = None

        for record in enrolled_records:
            try:
                stored_emb = self.str_to_embedding(record["embedding"])
                similarity = self.cosine_similarity(query_embedding, stored_emb)
                if similarity > best_similarity:
                    best_similarity = similarity
                    best_record = record
            except Exception as exc:  # noqa: BLE001
                logger.warning("Skipping record %s: %s", record.get("user_id"), exc)
                continue

        if best_record is None or best_similarity < threshold:
            return None

        return {
            "matched": True,
            "user_id": best_record["user_id"],
            "name": best_record["name"],
            "age_at_enrollment": best_record.get("age_at_enrollment"),
            "enrolled_at": best_record.get("enrolled_at"),
            "similarity": round(best_similarity, 4),
            "confidence": self.similarity_to_confidence(best_similarity),
        }

    # ── Serialisation Helpers ────────────────────────────────────

    @staticmethod
    def embedding_to_str(embedding: np.ndarray) -> str:
        """Serialise a float32 numpy embedding to a base64 string for DB storage."""
        return base64.b64encode(embedding.astype(np.float32).tobytes()).decode("utf-8")

    @staticmethod
    def str_to_embedding(encoded: str) -> np.ndarray:
        """Deserialise a base64 string back to a float32 numpy embedding."""
        raw = base64.b64decode(encoded.encode("utf-8"))
        return np.frombuffer(raw, dtype=np.float32).copy()
