"""
Aegis AI - Facial Feature Extraction
Extracts ageing markers, skin texture, facial proportions using OpenCV + MediaPipe.
"""
import cv2
import numpy as np
from typing import Dict, Any, List, Optional


# MediaPipe Face Mesh landmark indices for key regions
LANDMARKS = {
    "left_eye": [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246],
    "right_eye": [362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384, 398],
    "left_eyebrow": [70, 63, 105, 66, 107, 55, 65, 52, 53, 46],
    "right_eyebrow": [336, 296, 334, 293, 300, 276, 283, 282, 295, 285],
    "nose": [1, 2, 5, 4, 19, 94, 97, 326, 327, 331, 279],
    "lips": [61, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185],
    "jaw_left": [172, 136, 150, 149, 176, 148, 152],
    "jaw_right": [397, 365, 379, 378, 400, 377, 152],
    "forehead": [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288],
    "left_cheek": [116, 117, 118, 119, 120, 121, 128, 126],
    "right_cheek": [345, 346, 347, 348, 349, 350, 357, 355],
}

WRINKLE_REGIONS = {
    "forehead": [(0.2, 0.05), (0.8, 0.22)],
    "left_eye_corner": [(0.05, 0.35), (0.32, 0.55)],
    "right_eye_corner": [(0.68, 0.35), (0.95, 0.55)],
    "nasolabial_left": [(0.15, 0.5), (0.4, 0.75)],
    "nasolabial_right": [(0.6, 0.5), (0.85, 0.75)],
    "mouth_area": [(0.3, 0.65), (0.7, 0.9)],
}


class FeatureExtractor:
    """Extracts facial ageing features from image + landmarks."""

    def extract_all_features(
        self,
        img_bgr: np.ndarray,
        landmarks: List[Dict],
        face_bbox: Optional[Dict] = None,
    ) -> Dict[str, Any]:
        """
        Main extraction pipeline. Returns dict of all ageing features.
        """
        if img_bgr is None or landmarks is None:
            return self._empty_features()

        h, w = img_bgr.shape[:2]
        img_gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)

        features = {}
        features["wrinkle_scores"] = self._analyze_wrinkles(img_gray, w, h)
        features["skin_texture"] = self._analyze_skin_texture(img_gray, landmarks, w, h)
        features["facial_proportions"] = self._analyze_proportions(landmarks, w, h)
        features["eye_features"] = self._analyze_eye_region(img_gray, landmarks, w, h)
        features["symmetry_score"] = self._compute_symmetry(landmarks, w, h)
        features["skin_tone"] = self._analyze_skin_tone(img_bgr, landmarks, w, h)
        features["overall_wrinkle_index"] = float(np.mean(list(features["wrinkle_scores"].values())))
        return features

    def _get_lm(self, landmarks: List[Dict], idx: int, w: int, h: int):
        """Get pixel coordinates of a landmark."""
        lm = landmarks[idx]
        return int(lm["x"] * w), int(lm["y"] * h)

    def _analyze_wrinkles(self, gray: np.ndarray, w: int, h: int) -> Dict[str, float]:
        """Detect wrinkles in key facial regions using Laplacian + Canny."""
        scores = {}
        for region, ((x1r, y1r), (x2r, y2r)) in WRINKLE_REGIONS.items():
            x1, y1 = int(x1r * w), int(y1r * h)
            x2, y2 = int(x2r * w), int(y2r * h)
            roi = gray[y1:y2, x1:x2]
            if roi.size == 0:
                scores[region] = 0.0
                continue
            # Enhance detail
            roi_blur = cv2.GaussianBlur(roi, (3, 3), 0)
            laplacian = cv2.Laplacian(roi_blur, cv2.CV_64F)
            lap_score = float(np.var(laplacian))
            # Canny edge count as wrinkle proxy
            edges = cv2.Canny(roi_blur, 30, 80)
            edge_density = float(np.sum(edges > 0)) / (roi.size + 1e-6)
            # Normalize: higher = more wrinkles
            combined = min(1.0, (lap_score / 500.0) * 0.5 + edge_density * 5.0 * 0.5)
            scores[region] = round(combined, 4)
        return scores

    def _analyze_skin_texture(
        self, gray: np.ndarray, landmarks: List[Dict], w: int, h: int
    ) -> Dict[str, float]:
        """Analyze skin texture roughness using LBP-like approach."""
        # Sample cheek region
        try:
            lx, ly = self._get_lm(landmarks, 119, w, h)
            rx, ry = self._get_lm(landmarks, 348, w, h)
            margin = int(w * 0.05)
            left_roi = gray[
                max(0, ly - margin): min(h, ly + margin),
                max(0, lx - margin): min(w, lx + margin),
            ]
            right_roi = gray[
                max(0, ry - margin): min(h, ry + margin),
                max(0, rx - margin): min(w, rx + margin),
            ]
            def texture_score(roi):
                if roi.size == 0:
                    return 0.0
                blur = cv2.GaussianBlur(roi, (5, 5), 0)
                diff = cv2.absdiff(roi, blur).astype(np.float32)
                return float(np.mean(diff))

            return {
                "left_cheek_roughness": round(texture_score(left_roi) / 30.0, 4),
                "right_cheek_roughness": round(texture_score(right_roi) / 30.0, 4),
                "overall_roughness": round(
                    (texture_score(left_roi) + texture_score(right_roi)) / 2 / 30.0, 4
                ),
            }
        except Exception:
            return {"left_cheek_roughness": 0.0, "right_cheek_roughness": 0.0, "overall_roughness": 0.0}

    def _analyze_proportions(
        self, landmarks: List[Dict], w: int, h: int
    ) -> Dict[str, float]:
        """Compute facial proportion ratios relevant to ageing."""
        try:
            # Eye distance
            le_x, le_y = self._get_lm(landmarks, 33, w, h)
            re_x, re_y = self._get_lm(landmarks, 263, w, h)
            eye_dist = float(np.sqrt((re_x - le_x) ** 2 + (re_y - le_y) ** 2))

            # Face width (cheek to cheek)
            lc_x, lc_y = self._get_lm(landmarks, 116, w, h)
            rc_x, rc_y = self._get_lm(landmarks, 345, w, h)
            face_width = float(np.sqrt((rc_x - lc_x) ** 2 + (rc_y - lc_y) ** 2))

            # Face height (forehead to chin)
            top_x, top_y = self._get_lm(landmarks, 10, w, h)
            chin_x, chin_y = self._get_lm(landmarks, 152, w, h)
            face_height = float(np.sqrt((chin_x - top_x) ** 2 + (chin_y - top_y) ** 2))

            # Nose to chin (lower face ratio)
            nose_x, nose_y = self._get_lm(landmarks, 1, w, h)
            lower_face = float(np.sqrt((chin_x - nose_x) ** 2 + (chin_y - nose_y) ** 2))

            return {
                "eye_distance_ratio": round(eye_dist / (face_width + 1e-6), 4),
                "face_aspect_ratio": round(face_height / (face_width + 1e-6), 4),
                "lower_face_ratio": round(lower_face / (face_height + 1e-6), 4),
                "interpupillary_px": round(eye_dist, 2),
            }
        except Exception:
            return {
                "eye_distance_ratio": 0.0,
                "face_aspect_ratio": 0.0,
                "lower_face_ratio": 0.0,
                "interpupillary_px": 0.0,
            }

    def _analyze_eye_region(
        self, gray: np.ndarray, landmarks: List[Dict], w: int, h: int
    ) -> Dict[str, float]:
        """Analyze eye openness and under-eye area (ageing indicator)."""
        try:
            # Left eye vertical span
            lt_x, lt_y = self._get_lm(landmarks, 159, w, h)
            lb_x, lb_y = self._get_lm(landmarks, 145, w, h)
            left_eye_open = float(abs(lb_y - lt_y))

            # Right eye vertical span
            rt_x, rt_y = self._get_lm(landmarks, 386, w, h)
            rb_x, rb_y = self._get_lm(landmarks, 374, w, h)
            right_eye_open = float(abs(rb_y - rt_y))

            face_h = gray.shape[0]
            return {
                "left_eye_openness": round(left_eye_open / (face_h + 1e-6), 4),
                "right_eye_openness": round(right_eye_open / (face_h + 1e-6), 4),
                "eye_asymmetry": round(
                    abs(left_eye_open - right_eye_open) / (face_h + 1e-6), 4
                ),
            }
        except Exception:
            return {"left_eye_openness": 0.0, "right_eye_openness": 0.0, "eye_asymmetry": 0.0}

    def _compute_symmetry(
        self, landmarks: List[Dict], w: int, h: int
    ) -> float:
        """Compute facial symmetry score (1.0 = perfect)."""
        try:
            # Compare distances of mirrored landmark pairs
            pairs = [
                (33, 263),   # eyes
                (70, 300),   # eyebrows
                (116, 345),  # cheeks
                (61, 291),   # mouth corners
            ]
            # Reference: nose center x
            nose_x = landmarks[1]["x"] * w
            diffs = []
            for l_idx, r_idx in pairs:
                lx = abs(landmarks[l_idx]["x"] * w - nose_x)
                rx = abs(landmarks[r_idx]["x"] * w - nose_x)
                ratio = min(lx, rx) / (max(lx, rx) + 1e-6)
                diffs.append(ratio)
            return round(float(np.mean(diffs)), 4)
        except Exception:
            return 0.0

    def _analyze_skin_tone(
        self, img_bgr: np.ndarray, landmarks: List[Dict], w: int, h: int
    ) -> Dict[str, float]:
        """Measure skin tone uniformity (relevant for ageing spots)."""
        try:
            lx, ly = self._get_lm(landmarks, 119, w, h)
            margin = int(w * 0.04)
            roi = img_bgr[
                max(0, ly - margin): min(img_bgr.shape[0], ly + margin),
                max(0, lx - margin): min(w, lx + margin),
            ]
            if roi.size == 0:
                return {"uniformity": 0.0, "brightness": 0.0}
            hsv = cv2.cvtColor(roi, cv2.COLOR_BGR2HSV)
            sat_std = float(np.std(hsv[:, :, 1]))
            val_mean = float(np.mean(hsv[:, :, 2]))
            return {
                "uniformity": round(1.0 - min(1.0, sat_std / 50.0), 4),
                "brightness": round(val_mean / 255.0, 4),
            }
        except Exception:
            return {"uniformity": 0.0, "brightness": 0.0}

    def _empty_features(self) -> Dict[str, Any]:
        return {
            "wrinkle_scores": {},
            "skin_texture": {},
            "facial_proportions": {},
            "eye_features": {},
            "symmetry_score": 0.0,
            "skin_tone": {},
            "overall_wrinkle_index": 0.0,
        }
