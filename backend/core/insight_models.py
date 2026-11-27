"""
Aegis AI - Shared InsightFace model loader (singleton)

A single InsightFace `buffalo_l` FaceAnalysis instance serves the whole app:
  - face detection (SCRFD)
  - age estimation (genderage)   → used by the biological age predictor
  - 512-dim ArcFace embeddings   → used by face recognition

Loading one pack once keeps the CPU/RAM footprint small on low-end machines.

IMPORTANT: InsightFace's `app.get()` expects a **BGR** image (the OpenCV
convention, i.e. the array returned by `cv2.imread`). Do NOT convert to RGB
first — the recognition model swaps channels internally.
"""
import logging
import threading
from typing import List, Optional

import numpy as np

from backend.utils.config import INSIGHTFACE_PACK

logger = logging.getLogger(__name__)

_app = None
_load_attempted = False
_load_error: Optional[str] = None
_lock = threading.Lock()


def get_insightface_app():
    """
    Return a prepared InsightFace FaceAnalysis app, or None if it cannot load.

    The result is cached. If loading fails once, subsequent calls return None
    without retrying (so a missing model never silently degrades behaviour).
    """
    global _app, _load_attempted, _load_error

    if _app is not None:
        return _app

    with _lock:
        if _app is not None:
            return _app
        if _load_attempted:
            return None  # already failed; don't thrash

        _load_attempted = True
        try:
            from insightface.app import FaceAnalysis

            app = FaceAnalysis(
                name=INSIGHTFACE_PACK,
                providers=["CPUExecutionProvider"],
            )
            app.prepare(ctx_id=0, det_size=(640, 640))
            _app = app
            logger.info(
                "InsightFace '%s' loaded (detection + age + recognition).",
                INSIGHTFACE_PACK,
            )
            return _app
        except Exception as exc:  # noqa: BLE001 - report any load failure honestly
            _load_error = str(exc)
            logger.error("InsightFace could not be loaded: %s", exc)
            return None


def insightface_available() -> bool:
    """True if the shared InsightFace app is usable."""
    return get_insightface_app() is not None


def get_load_error() -> Optional[str]:
    """Return the last load error string, if any."""
    return _load_error


def get_faces(img_bgr: np.ndarray) -> List:
    """
    Detect faces on a BGR image. Returns InsightFace Face objects sorted
    largest-first (so [0] is the most prominent face). Empty list if the model
    is unavailable or no face is found.
    """
    app = get_insightface_app()
    if app is None or img_bgr is None or img_bgr.size == 0:
        return []
    faces = app.get(img_bgr)  # BGR in, per InsightFace convention
    faces.sort(
        key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]),
        reverse=True,
    )
    return faces
