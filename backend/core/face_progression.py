"""
SmartAge AI - Face Age Progression Module (v4 — Production Quality)
=======================================================================
Generates realistic future face images at +5, +10, +20, +30 years.

Strategy: High-quality pure OpenCV/NumPy pipeline driven by 468-point MediaPipe
landmarks. No GAN blending (which degraded quality). Each effect is scientifically
grounded and produces clearly visible, realistic aging at every step.

Pipeline (in order):
  1. Structural sagging  — mesh-warp jaw, jowls, brow down
  2. Skin tone shift     — desaturation + yellow/sallow hue
  3. Wrinkle synthesis   — DoG-based texture depth enhancement
  4. Crow's feet         — targeted eye-corner crease rendering
  5. Nasolabial folds    — smile-line depth boost
  6. Under-eye bags      — puffiness + dark-circle darkening
  7. Skin roughness      — multi-scale noise on face region only
  8. Age spots           — soft hyperpigmentation blobs
  9. Hair greying        — luminance-based greying with temple bias
 10. Forehead aging      — forehead darkening + volume reduction

Author: SmartAge AI
"""
import cv2
import numpy as np
import logging
import random
import math
from PIL import Image
from pathlib import Path
from typing import Dict, Optional, List, Tuple
from backend.utils.config import UPLOAD_DIR, AGE_STEPS
from backend.core.gan_aging import GanFaceAger, target_group_for
from backend.core.bfl_aging import BflFaceAger
from backend.core.local_sd_aging import LocalSdFaceAger
from backend.core.hf_inference_aging import HfInferenceFaceAger
from backend.core.openvino_sd_aging import OpenVinoSdFaceAger

logger = logging.getLogger(__name__)


class FaceProgressionGenerator:
    """
    Face age progression with six engines:
      - "bfl":        Black Forest Labs FLUX.1.1-ultra API (Cloud, premium quality).
      - "local_sd":   Stable Diffusion 1.5 Image-to-Image (Local GPU, photorealistic).
      - "hf_api":     Hugging Face Inference API (Cloud, free, no GPU needed).
      - "openvino":   OpenVINO Stable Diffusion (CPU, offline, no GPU needed).
      - "ipcgans":    the real trained IPCGAN generator (ONNX, CPU) - local GAN.
      - "opencv":     a landmark-guided OpenCV filter pipeline - 100% free offline.

    After `generate_progressions`, `last_method_used` reports which engine
    actually produced the images.
    """

    def __init__(self):
        self.ort_session = None
        self.gan = GanFaceAger()
        self.bfl_ager = BflFaceAger()
        self.local_sd_ager = LocalSdFaceAger()
        self.hf_ager = HfInferenceFaceAger()
        self.openvino_ager = OpenVinoSdFaceAger()
        self.last_method_used = "opencv"

    # ──────────────────────────────────────────────────────────────────────────
    # PUBLIC ENTRY POINT
    # ──────────────────────────────────────────────────────────────────────────
    def generate_progressions(
        self,
        img_bgr: np.ndarray,
        current_age: float,
        session_id: str,
        landmarks: Optional[List[Dict[str, float]]] = None,
        bbox: Optional[Dict[str, int]] = None,
        model_choice: str = "opencv",
        facial_hair: str = "natural",
    ) -> Dict[int, str]:
        # Use the requested model
        use_gan = model_choice == "ipcgans" and self.gan.available
        use_bfl = model_choice == "bfl" and self.bfl_ager.available
        use_local_sd = model_choice == "local_sd" and self.local_sd_ager.available
        use_hf = model_choice == "hf_api" and self.hf_ager.available
        use_openvino = model_choice == "openvino" and self.openvino_ager.available

        if model_choice == "ipcgans" and not self.gan.available:
            logger.warning(
                "IPCGAN requested but unavailable (%s); falling back to OpenCV.",
                self.gan.load_error,
            )
        elif model_choice == "local_sd" and not self.local_sd_ager.available:
            logger.warning(
                "Local Stable Diffusion requested but unavailable (%s); falling back to OpenCV.",
                self.local_sd_ager.load_error,
            )
        elif model_choice == "bfl" and not self.bfl_ager.available:
            logger.warning(
                "BFL API requested but unavailable (missing key); falling back to OpenCV."
            )
        elif model_choice == "hf_api" and not self.hf_ager.available:
            logger.warning(
                "HF Inference API requested but unavailable (%s); falling back to OpenCV.",
                self.hf_ager.load_error,
            )
        elif model_choice == "openvino" and not self.openvino_ager.available:
            logger.warning(
                "OpenVINO SD requested but unavailable (%s); falling back to OpenCV.",
                self.openvino_ager.load_error,
            )

        # Determine which engine is active
        if use_bfl:
            self.last_method_used = "bfl"
        elif use_local_sd:
            self.last_method_used = "local_sd"
        elif use_hf:
            self.last_method_used = "hf_api"
        elif use_openvino:
            self.last_method_used = "openvino"
        elif use_gan:
            self.last_method_used = "ipcgans"
        else:
            self.last_method_used = "opencv"

        results = {}
        # Same framing as aged crops so slider baseline isn't the full photo (looks zoomed/soft)
        if bbox is not None:
            try:
                results[0] = self._save_baseline_crop(img_bgr, bbox, session_id)
            except Exception as e:
                logger.warning(f"Baseline crop save failed: {e}")

        for years in AGE_STEPS:
            try:
                if use_bfl:
                    target_age = int(current_age + years)
                    img_path = self._age_face_bfl(img_bgr, target_age, years, session_id, bbox, landmarks)
                    if img_path is None:
                        img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                elif use_local_sd:
                    target_age = int(current_age + years)
                    img_path = self._age_face_local_sd(
                        img_bgr,
                        target_age,
                        years,
                        session_id,
                        facial_hair=facial_hair,
                        landmarks=landmarks,
                        bbox=bbox,
                    )
                    if img_path is None:
                        img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                elif use_hf:
                    target_age = int(current_age + years)
                    img_path = self._age_face_hf(img_bgr, target_age, years, session_id, bbox, landmarks)
                    if img_path is None:
                        img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                elif use_openvino:
                    target_age = int(current_age + years)
                    img_path = self._age_face_openvino(img_bgr, target_age, years, session_id, bbox, landmarks)
                    if img_path is None:
                        img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                elif use_gan:
                    img_path = self._age_face_gan(img_bgr, current_age, years, session_id, landmarks, bbox)
                    if img_path is None:
                        # Per-image GAN failure → labelled OpenCV fallback for this step.
                        img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                else:
                    img_path = self._age_face_opencv(img_bgr, years, session_id, landmarks, bbox)
                results[years] = img_path
                logger.info(f"Generated +{years}yr progression ({self.last_method_used}): {img_path}")
            except Exception as e:
                logger.error(f"Failed +{years}yr: {e}", exc_info=True)
                try:
                    results[years] = self._age_face_no_landmarks(img_bgr, years, session_id)
                except Exception as e2:
                    logger.error(f"Fallback failed: {e2}")
        # Clean up OpenVINO SD pipeline memory immediately after completing progression loop
        if use_openvino:
            try:
                self.openvino_ager._pipeline = None
                import gc
                gc.collect()
                logger.info("Cleaned up OpenVINO SD pipeline memory from RAM.")
            except Exception as clean_err:
                logger.error(f"Error cleaning up OpenVINO memory: {clean_err}")

        return results

    def _age_face_gan(
        self,
        img_bgr: np.ndarray,
        current_age: float,
        years: int,
        session_id: str,
        landmarks: Optional[List[Dict[str, float]]],
        bbox: Optional[Dict[str, int]],
    ) -> Optional[str]:
        """Age a face using the real IPCGAN; returns saved path or None on failure."""
        target_group = target_group_for(current_age, years)
        aged_pil = self.gan.age_face(img_bgr, target_group, bbox=bbox)
        if aged_pil is None:
            return None
        
        # Convert PIL image to BGR array for GFPGAN face restoration
        aged_bgr = cv2.cvtColor(np.array(aged_pil), cv2.COLOR_RGB2BGR)
        restored_bgr = self._restore_face_with_gfpgan(aged_bgr)

        # Apply Inner Face Blending if landmarks and bbox are available to preserve identity
        if landmarks is not None and bbox is not None:
            try:
                h, w = img_bgr.shape[:2]
                fw, fh = bbox["w"], bbox["h"]
                
                # Match the exact padding used in GanFaceAger._crop_face:
                pad_x = int(fw * 0.25)
                pad_y = int(fh * 0.35)
                x1_rect = max(0, bbox["x"] - pad_x)
                y1_rect = max(0, bbox["y"] - pad_y)
                x2_rect = min(w, bbox["x"] + fw + pad_x)
                y2_rect = min(h, bbox["y"] + fh + pad_y)

                # Match the exact square crop transformation in GanFaceAger._preprocess:
                ch, cw = y2_rect - y1_rect, x2_rect - x1_rect
                side = min(ch, cw)
                top = (ch - side) // 2
                left = (cw - side) // 2

                final_x1 = x1_rect + left
                final_y1 = y1_rect + top
                final_x2 = final_x1 + side
                final_y2 = final_y1 + side

                # Get original crop and resize to 512x512
                orig_crop = img_bgr[final_y1:final_y2, final_x1:final_x2]
                orig_512 = cv2.resize(orig_crop, (512, 512))

                # Map landmarks to 512x512 cropped space
                pts = np.array([[int(lm["x"] * w), int(lm["y"] * h)] for lm in landmarks])
                pts_cropped = []
                for pt in pts:
                    px = int((pt[0] - final_x1) * 512 / side)
                    py = int((pt[1] - final_y1) * 512 / side)
                    pts_cropped.append([px, py])
                pts_cropped = np.array(pts_cropped, dtype=np.int32)

                # Build face skin mask
                jaw_indices = [
                    10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
                    397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
                    172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
                ]
                jaw_pts = np.array([pts_cropped[i] for i in jaw_indices if i < len(pts_cropped)], dtype=np.int32)
                
                if len(jaw_pts) >= 3:
                    m = np.zeros((512, 512), dtype=np.uint8)
                    cv2.fillPoly(m, [jaw_pts], 255)
                    face_mask = cv2.GaussianBlur(m.astype(np.float32), (31, 31), 0) / 255.0

                    # Blend: Keep original head/hair/clothing/background, but blend inner face details
                    # (wrinkles, eyes, nose, mouth) with the GAN aged face at 75% strength
                    blend_alpha = face_mask * 0.75
                    restored_bgr = orig_512 * (1.0 - blend_alpha[:, :, np.newaxis]) + restored_bgr * blend_alpha[:, :, np.newaxis]
                    restored_bgr = np.clip(restored_bgr, 0, 255).astype(np.uint8)
            except Exception as e:
                logger.error(f"Failed to apply inner face blending: {e}")

        restored_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))
        return self._save_progression_image(restored_pil, years, session_id)

    def _age_face_local_sd(
        self,
        img_bgr: np.ndarray,
        target_age: int,
        years: int,
        session_id: str,
        facial_hair: str = "natural",
        landmarks: Optional[List[Dict[str, float]]] = None,
        bbox: Optional[Dict[str, int]] = None,
    ) -> Optional[str]:
        """
        Age face with local SD on a padded face crop, then blend back into the
        original frame. Full-frame img2img was stretching faces and looking unnatural.
        """
        h, w = img_bgr.shape[:2]
        if bbox is None:
            aged_bgr = self.local_sd_ager.age_face(
                img_bgr, target_age, years, facial_hair=facial_hair, session_id=session_id
            )
            if aged_bgr is None:
                return None
            aged_pil = Image.fromarray(cv2.cvtColor(aged_bgr, cv2.COLOR_BGR2RGB))
            return self._save_progression_image(aged_pil, years, session_id)

        fw, fh = int(bbox["w"]), int(bbox["h"])
        # Out framing first — SD pad must fully contain it so baseline/aged share one box
        out_pad_x = int(fw * 0.55)
        out_pad_y_top = int(fh * 0.70)
        out_pad_y_bot = int(fh * 0.55)
        ox1 = max(0, int(bbox["x"]) - out_pad_x)
        oy1 = max(0, int(bbox["y"]) - out_pad_y_top)
        ox2 = min(w, int(bbox["x"]) + fw + out_pad_x)
        oy2 = min(h, int(bbox["y"]) + fh + out_pad_y_bot)

        # SD work crop = out box (same pixels baseline will use)
        x1, y1, x2, y2 = ox1, oy1, ox2, oy2
        crop = img_bgr[y1:y2, x1:x2].copy()
        if crop.size == 0:
            return None

        aged_crop = self.local_sd_ager.age_face(
            crop, target_age, years, facial_hair=facial_hair, session_id=session_id
        )
        if aged_crop is None:
            return None

        if aged_crop.shape[:2] != crop.shape[:2]:
            aged_crop = cv2.resize(aged_crop, (crop.shape[1], crop.shape[0]), interpolation=cv2.INTER_LANCZOS4)

        # Early align so detail blend isn't ghosted
        aged_crop = self._match_face_scale(crop, aged_crop)

        # Eyes/nose identity only — full-frame blend was wiping beard + dark hair back in
        detail_keep = {5: 0.65, 10: 0.48, 20: 0.30, 30: 0.15}.get(int(years), 0.35)
        aged_crop = self._restore_inner_detail(crop, aged_crop, strength=detail_keep)
        keep_face = {5: 0.30, 10: 0.22, 20: 0.14, 30: 0.08}.get(int(years), 0.15)
        aged_crop = self._blend_upper_face_only(crop, aged_crop, keep_face)
        aged_crop = self._opencv_finish_aging(aged_crop, int(years), session_id)
        soft = cv2.GaussianBlur(aged_crop, (0, 0), 1.0)
        aged_crop = cv2.addWeighted(aged_crop, 1.35, soft, -0.35, 0)

        # FINAL align to baseline crop — post-process was leaving ~30px eye jump in slider
        aged_crop = self._match_face_scale(crop, aged_crop)

        aged_pil = Image.fromarray(cv2.cvtColor(aged_crop, cv2.COLOR_BGR2RGB))
        base_path = Path(UPLOAD_DIR) / "progressions" / session_id / "progression_0yr.png"
        if base_path.exists():
            try:
                base_bgr = cv2.imread(str(base_path))
                if base_bgr is not None:
                    if aged_crop.shape[:2] != base_bgr.shape[:2]:
                        aged_crop = cv2.resize(
                            aged_crop,
                            (base_bgr.shape[1], base_bgr.shape[0]),
                            interpolation=cv2.INTER_LANCZOS4,
                        )
                    aged_crop = self._match_face_scale(base_bgr, aged_crop)
                    aged_pil = Image.fromarray(cv2.cvtColor(aged_crop, cv2.COLOR_BGR2RGB))
                else:
                    bw, bh = Image.open(base_path).size
                    if aged_pil.size != (bw, bh):
                        aged_pil = aged_pil.resize((bw, bh), Image.LANCZOS)
            except Exception:
                pass
        return self._save_progression_image(aged_pil, years, session_id)

    def _save_baseline_crop(
        self, img_bgr: np.ndarray, bbox: Dict[str, int], session_id: str
    ) -> str:
        """Unaged face crop — same box as local_sd progression outputs."""
        h, w = img_bgr.shape[:2]
        fw, fh = int(bbox["w"]), int(bbox["h"])
        out_pad_x = int(fw * 0.55)
        out_pad_y_top = int(fh * 0.70)
        out_pad_y_bot = int(fh * 0.55)
        ox1 = max(0, int(bbox["x"]) - out_pad_x)
        oy1 = max(0, int(bbox["y"]) - out_pad_y_top)
        ox2 = min(w, int(bbox["x"]) + fw + out_pad_x)
        oy2 = min(h, int(bbox["y"]) + fh + out_pad_y_bot)
        crop = img_bgr[oy1:oy2, ox1:ox2]
        pil = Image.fromarray(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
        return self._save_progression_image(pil, 0, session_id)

    def _blend_upper_face_only(
        self, original: np.ndarray, aged: np.ndarray, keep: float
    ) -> np.ndarray:
        """Pull identity only on eyes/nose/cheeks — never hair top or jaw (keeps beard/white hair)."""
        if keep <= 0.02:
            return aged
        h, w = original.shape[:2]
        yy, xx = np.ogrid[:h, :w]
        cy, cx = h * 0.40, w * 0.50
        ry, rx = max(h * 0.26, 1), max(w * 0.28, 1)
        mask = ((yy - cy) / ry) ** 2 + ((xx - cx) / rx) ** 2
        mask = np.clip(1.0 - mask, 0.0, 1.0).astype(np.float32)
        mask[: int(h * 0.28), :] = 0.0  # hair
        mask[int(h * 0.56) :, :] = 0.0  # beard / jaw
        mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=max(w * 0.03, 1.0))
        mask = (mask * float(keep))[:, :, np.newaxis]
        out = original.astype(np.float32) * mask + aged.astype(np.float32) * (1.0 - mask)
        return np.clip(out, 0, 255).astype(np.uint8)

    def _opencv_finish_aging(self, img_bgr: np.ndarray, years: int, session_id: str) -> np.ndarray:
        """Natural salt-pepper greying — soft desat only (no speckled white dots)."""
        intensity = {5: 0.10, 10: 0.22, 20: 0.40, 30: 0.58}.get(int(years), min(years / 30.0, 1.0) * 0.45)
        if intensity < 0.08:
            return img_bgr

        h, w = img_bgr.shape[:2]
        result = img_bgr.copy()

        # Mild whole-face skin aging
        hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] *= max(0.80, 1.0 - intensity * 0.12)
        result = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)

        hsv2 = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype(np.float32)
        sat, val = hsv2[:, :, 1], hsv2[:, :, 2]
        dark = np.clip((170.0 - val) / 170.0, 0, 1)
        hair_like = dark * np.clip(1.0 - sat / 160.0, 0.4, 1.0)

        hair_mask = np.zeros((h, w), dtype=np.float32)
        hair_mask[: int(h * 0.34), :] = 1.0
        hair_mask[: int(h * 0.46), : int(w * 0.22)] = np.maximum(
            hair_mask[: int(h * 0.46), : int(w * 0.22)], 0.85
        )
        hair_mask[: int(h * 0.46), int(w * 0.78) :] = np.maximum(
            hair_mask[: int(h * 0.46), int(w * 0.78) :], 0.85
        )
        beard_mask = np.zeros((h, w), dtype=np.float32)
        beard_mask[int(h * 0.52) :, :] = 1.0
        hair_mask = cv2.GaussianBlur(hair_mask, (0, 0), sigmaX=w * 0.05)
        beard_mask = cv2.GaussianBlur(beard_mask, (0, 0), sigmaX=w * 0.06)

        # Softer amounts — SD already greys; this only nudges toward natural ash
        hair_amt = {5: 0.18, 10: 0.32, 20: 0.48, 30: 0.65}.get(int(years), intensity)
        beard_amt = {5: 0.10, 10: 0.22, 20: 0.38, 30: 0.55}.get(int(years), intensity * 0.7)
        zone = np.clip(hair_mask * hair_amt + beard_mask * beard_amt, 0, 1) * hair_like
        zone = cv2.GaussianBlur(zone, (0, 0), sigmaX=max(w * 0.01, 1.0))

        # Warm natural grey (avoid blue cast) — keep original luminance texture
        gray = cv2.cvtColor(result, cv2.COLOR_BGR2GRAY).astype(np.float32)
        # Slight lift + tiny warm bias (B channel a bit lower in blend)
        warm_gray = np.dstack([
            np.clip(gray * 0.92 + 28, 0, 255),  # B
            np.clip(gray * 0.94 + 32, 0, 255),  # G
            np.clip(gray * 0.96 + 36, 0, 255),  # R
        ])
        # Blend softly so hair strands stay, not digital sparkle
        a = zone[:, :, np.newaxis] * (0.45 + intensity * 0.35)
        out = result.astype(np.float32) * (1.0 - a) + warm_gray * a
        return np.clip(out, 0, 255).astype(np.uint8)

    def _restore_inner_detail(
        self, original_crop: np.ndarray, aged_crop: np.ndarray, strength: float = 0.7
    ) -> np.ndarray:
        """Bring original sharpness back only in the inner face (avoids cheek silhouette seams)."""
        if strength <= 0.05:
            return aged_crop
        h, w = original_crop.shape[:2]
        yy, xx = np.ogrid[:h, :w]
        cy, cx = h * 0.42, w * 0.50
        ry, rx = h * 0.38, w * 0.32
        mask = ((yy - cy) / max(ry, 1)) ** 2 + ((xx - cx) / max(rx, 1)) ** 2
        mask = np.clip(1.0 - mask, 0.0, 1.0).astype(np.float32) * float(strength)
        mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=max(w, h) * 0.04)
        mask = mask[:, :, np.newaxis]

        sigma = 2.0
        aged_f = aged_crop.astype(np.float32)
        orig_f = original_crop.astype(np.float32)
        detailed = cv2.GaussianBlur(aged_f, (0, 0), sigma) + (
            orig_f - cv2.GaussianBlur(orig_f, (0, 0), sigma)
        )
        out = aged_f * (1.0 - mask) + detailed * mask
        return np.clip(out, 0, 255).astype(np.uint8)

    @staticmethod
    def _eye_centers_px(landmarks, w: int, h: int):
        """MediaPipe eye centers in pixels, or None."""
        if not landmarks or len(landmarks) < 400:
            return None
        # Left / right eye rings (robust average)
        left_idx = (33, 133, 160, 159, 158, 144, 145, 153)
        right_idx = (362, 263, 387, 386, 385, 373, 374, 380)

        def _avg(idxs):
            pts = [(landmarks[i]["x"] * w, landmarks[i]["y"] * h) for i in idxs if i < len(landmarks)]
            if not pts:
                return None
            return float(np.mean([p[0] for p in pts])), float(np.mean([p[1] for p in pts]))

        left, right = _avg(left_idx), _avg(right_idx)
        if left is None or right is None:
            return None
        return left, right

    def _match_face_scale(self, original_crop: np.ndarray, aged_crop: np.ndarray) -> np.ndarray:
        """
        Iteratively lock eye midpoints + inter-eye distance to baseline.
        Partial affine left ~24–29px vertical error; this loop drives dy near 0.
        """
        try:
            from backend.core.face_detection import FaceDetector

            if aged_crop.shape[:2] != original_crop.shape[:2]:
                aged_crop = cv2.resize(
                    aged_crop,
                    (original_crop.shape[1], original_crop.shape[0]),
                    interpolation=cv2.INTER_LANCZOS4,
                )

            detector = FaceDetector()
            orig = detector.detect_face(original_crop)
            ch, cw = original_crop.shape[:2]
            o_eyes = self._eye_centers_px(orig.get("landmarks"), cw, ch)
            if not o_eyes:
                ob = orig.get("bbox")
                if not orig.get("detected") or not ob:
                    return aged_crop
                # Fallback: bbox center lock once
                aged = detector.detect_face(aged_crop)
                ab = aged.get("bbox")
                if not ab:
                    return aged_crop
                s = float(np.clip(ob["w"] / max(ab["w"], 1), 0.75, 1.35))
                ocx, ocy = ob["x"] + ob["w"] / 2.0, ob["y"] + ob["h"] / 2.0
                acx, acy = ab["x"] + ab["w"] / 2.0, ab["y"] + ab["h"] / 2.0
                M = np.float32([[s, 0, ocx - s * acx], [0, s, ocy - s * acy]])
                return cv2.warpAffine(
                    aged_crop, M, (cw, ch),
                    flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT_101,
                )

            (olx, oly), (orx, ory) = o_eyes
            o_dist = max(float(np.hypot(orx - olx, ory - oly)), 1.0)
            ocx, ocy = (olx + orx) / 2.0, (oly + ory) / 2.0

            aligned = aged_crop
            for _ in range(4):
                aged = detector.detect_face(aligned)
                a_eyes = self._eye_centers_px(aged.get("landmarks"), cw, ch)
                if not a_eyes:
                    break
                (alx, aly), (arx, ary) = a_eyes
                a_dist = max(float(np.hypot(arx - alx, ary - aly)), 1.0)
                acx, acy = (alx + arx) / 2.0, (aly + ary) / 2.0
                s = float(np.clip(o_dist / a_dist, 0.80, 1.25))
                dx = ocx - s * acx
                dy = ocy - s * acy
                if abs(1.0 - s) < 0.008 and abs(dx) < 1.5 and abs(dy) < 1.5:
                    break
                M = np.float32([[s, 0.0, dx], [0.0, s, dy]])
                aligned = cv2.warpAffine(
                    aligned, M, (cw, ch),
                    flags=cv2.INTER_LINEAR,
                    borderMode=cv2.BORDER_REFLECT_101,
                )
            return aligned
        except Exception as e:
            logger.warning(f"Face scale match failed, using raw aged crop: {e}")
        return aged_crop

    def _restore_face_with_gfpgan(self, img_bgr: np.ndarray) -> np.ndarray:
        """Upscale and restore face using GFPGAN ONNX model."""
        import onnxruntime as ort
        model_path = Path("models/gfpgan_1.4.onnx")
        if not model_path.exists():
            logger.warning(f"GFPGAN model not found at {model_path}, skipping face restoration.")
            return img_bgr

        try:
            # Lazy initialize session
            if not hasattr(self, "gfpgan_session") or self.gfpgan_session is None:
                logger.info(f"Initializing GFPGAN session with model: {model_path}")
                self.gfpgan_session = ort.InferenceSession(str(model_path), providers=["CPUExecutionProvider"])

            h, w = img_bgr.shape[:2]
            img_512 = cv2.resize(img_bgr, (512, 512))
            img_rgb = cv2.cvtColor(img_512, cv2.COLOR_BGR2RGB)
            img_normalized = (img_rgb.astype(np.float32) - 127.5) / 127.5
            img_input = img_normalized.transpose(2, 0, 1)[np.newaxis, :, :, :] # NCHW

            # Run inference
            outputs = self.gfpgan_session.run(["output"], {"input": img_input})
            output_data = outputs[0][0] # CHW

            # Postprocess back to [0, 255] and BGR
            output_normalized = (output_data.transpose(1, 2, 0) + 1.0) * 127.5
            restored_bgr = cv2.cvtColor(np.clip(output_normalized, 0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR)

            if h != 512 or w != 512:
                restored_bgr = cv2.resize(restored_bgr, (w, h))

            return restored_bgr
        except Exception as e:
            logger.error(f"GFPGAN face restoration failed: {e}")
            return img_bgr

    def _age_face_bfl(
        self,
        img_bgr: np.ndarray,
        target_age: int,
        years: int,
        session_id: str,
        bbox: Optional[Dict[str, int]],
        landmarks: Optional[List[Dict[str, float]]],
    ) -> Optional[str]:
        """Age a face using Black Forest Labs' official API (FLUX.1 [pro] Ultra); returns saved path or None."""
        if not self.bfl_ager.available:
            logger.warning("BFL engine requested but token not set.")
            return None

        # 1. Crop face and save to a temporary path
        crop = self._crop_face(img_bgr, bbox)
        temp_dir = Path(UPLOAD_DIR) / "temp" / session_id
        temp_dir.mkdir(parents=True, exist_ok=True)
        temp_path = temp_dir / f"bfl_input_{years}yr.png"
        cv2.imwrite(str(temp_path), crop)

        try:
            # 2. Call BFL API
            url = self.bfl_ager.age_face(str(temp_path), target_age)
            if not url:
                return None

            # 3. Download the result as numpy array
            import urllib.request
            resp_bytes = urllib.request.urlopen(url).read()
            arr = np.asarray(bytearray(resp_bytes), dtype=np.uint8)
            bfl_bgr = cv2.imdecode(arr, -1)
            if bfl_bgr is None:
                logger.error("Failed to decode downloaded BFL image.")
                return None

            # Resize BFL output to 512x512
            bfl_512 = cv2.resize(bfl_bgr, (512, 512))

            # Apply Inner Face Blending if landmarks and bbox are available to preserve identity
            restored_bgr = bfl_512
            if landmarks is not None and bbox is not None:
                try:
                    h, w = img_bgr.shape[:2]
                    fw, fh = bbox["w"], bbox["h"]
                    pad_x = int(fw * 0.35)
                    pad_y = int(fh * 0.45)
                    x1 = max(0, bbox["x"] - pad_x)
                    y1 = max(0, bbox["y"] - pad_y)
                    x2 = min(w, bbox["x"] + fw + pad_x)
                    y2 = min(h, bbox["y"] + fh + pad_y)

                    # Get original crop and resize to 512x512
                    orig_crop = img_bgr[y1:y2, x1:x2]
                    orig_512 = cv2.resize(orig_crop, (512, 512))

                    # Map landmarks to 512x512 cropped space
                    pts = np.array([[int(lm["x"] * w), int(lm["y"] * h)] for lm in landmarks])
                    pts_cropped = []
                    for pt in pts:
                        px = int((pt[0] - x1) * 512 / (x2 - x1))
                        py = int((pt[1] - y1) * 512 / (y2 - y1))
                        pts_cropped.append([px, py])
                    pts_cropped = np.array(pts_cropped, dtype=np.int32)

                    # Build face skin mask
                    jaw_indices = [
                        10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
                        397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
                        172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
                    ]
                    jaw_pts = np.array([pts_cropped[i] for i in jaw_indices if i < len(pts_cropped)], dtype=np.int32)
                    
                    if len(jaw_pts) >= 3:
                        m = np.zeros((512, 512), dtype=np.uint8)
                        cv2.fillPoly(m, [jaw_pts], 255)
                        face_mask = cv2.GaussianBlur(m.astype(np.float32), (31, 31), 0) / 255.0

                        # Blend: Keep original head/hair/clothing/background, but blend inner face details
                        # (wrinkles, eyes, nose, mouth) with the BFL aged face at 75% strength
                        blend_alpha = face_mask * 0.75
                        restored_bgr = orig_512 * (1.0 - blend_alpha[:, :, np.newaxis]) + bfl_512 * blend_alpha[:, :, np.newaxis]
                        restored_bgr = np.clip(restored_bgr, 0, 255).astype(np.uint8)
                except Exception as e:
                    logger.error(f"Failed to apply inner face blending for BFL: {e}")

            restored_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))
            return self._save_progression_image(restored_pil, years, session_id)
        except Exception as e:
            logger.error(f"BFL face aging pipeline failed: {e}")
            return None
        finally:
            # Clean up temp file
            if temp_path.exists():
                try:
                    temp_path.unlink()
                except Exception:
                    pass

    def _age_face_hf(
        self,
        img_bgr: np.ndarray,
        target_age: int,
        years: int,
        session_id: str,
        bbox: Optional[Dict[str, int]],
        landmarks: Optional[List[Dict[str, float]]],
    ) -> Optional[str]:
        """Age a face using Hugging Face Inference API; returns saved path or None."""
        if not self.hf_ager.available:
            logger.warning("HF Inference API requested but token not set.")
            return None

        # Crop face and save to a temporary path
        crop = self._crop_face(img_bgr, bbox) if bbox else img_bgr
        temp_dir = Path(UPLOAD_DIR) / "temp" / session_id
        temp_dir.mkdir(parents=True, exist_ok=True)
        temp_path = temp_dir / f"hf_input_{years}yr.png"
        cv2.imwrite(str(temp_path), crop)

        try:
            # Call HF Inference API
            result_pil = self.hf_ager.age_face(str(temp_path), target_age)
            if result_pil is None:
                return None

            # Resize to 512x512 for consistency
            result_pil = result_pil.resize((512, 512), Image.LANCZOS)
            result_bgr = cv2.cvtColor(np.array(result_pil), cv2.COLOR_RGB2BGR)

            # Apply GFPGAN face restoration for ultra-high quality details
            restored_bgr = self._restore_face_with_gfpgan(result_bgr)

            # Apply face blending with original if landmarks are available
            if landmarks is not None and bbox is not None:
                try:
                    blended = self._blend_aged_face(
                        img_bgr, restored_bgr, bbox, landmarks, blend_strength=0.70
                    )
                    result_pil = Image.fromarray(cv2.cvtColor(blended, cv2.COLOR_BGR2RGB))
                except Exception as e:
                    logger.error(f"HF face blending failed: {e}")
                    result_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))
            else:
                result_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))

            return self._save_progression_image(result_pil, years, session_id)
        except Exception as e:
            logger.error(f"HF face aging pipeline failed: {e}")
            return None
        finally:
            if temp_path.exists():
                try:
                    temp_path.unlink()
                except Exception:
                    pass

    def _age_face_openvino(
        self,
        img_bgr: np.ndarray,
        target_age: int,
        years: int,
        session_id: str,
        bbox: Optional[Dict[str, int]],
        landmarks: Optional[List[Dict[str, float]]],
    ) -> Optional[str]:
        """Age a face using OpenVINO SD on CPU; returns saved path or None."""
        if not self.openvino_ager.available:
            logger.warning("OpenVINO SD requested but not available.")
            return None

        # 1. Crop face region
        crop = self._crop_face(img_bgr, bbox) if bbox is not None else img_bgr
        if crop is None:
            crop = img_bgr
        try:
            # 2. Run OpenVINO SD on CPU on cropped face
            aged_bgr = self.openvino_ager.age_face(crop, target_age, years)
            if aged_bgr is None:
                return None

            # 3. Apply GFPGAN face restoration to remove latent noise, seams, and enhance photorealism
            restored_bgr = self._restore_face_with_gfpgan(aged_bgr)

            # 4. Blend the aged cropped face back onto the original crop using jawline mask
            if landmarks is not None and bbox is not None:
                try:
                    blended = self._blend_aged_face(
                        img_bgr, restored_bgr, bbox, landmarks, blend_strength=0.70
                    )
                    result_pil = Image.fromarray(cv2.cvtColor(blended, cv2.COLOR_BGR2RGB))
                except Exception as blend_err:
                    logger.error(f"OpenVINO face blending failed: {blend_err}")
                    result_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))
            else:
                result_pil = Image.fromarray(cv2.cvtColor(restored_bgr, cv2.COLOR_BGR2RGB))

            return self._save_progression_image(result_pil, years, session_id)
        except Exception as e:
            logger.error(f"OpenVINO face aging pipeline failed: {e}")
            return None

    def _blend_aged_face(
        self,
        orig_bgr: np.ndarray,
        aged_bgr: np.ndarray,
        bbox: Dict[str, int],
        landmarks: List[Dict[str, float]],
        blend_strength: float = 0.75,
    ) -> np.ndarray:
        """Blend an aged face onto the original using landmark-aligned mask."""
        h, w = orig_bgr.shape[:2]
        fw, fh = bbox["w"], bbox["h"]
        pad_x = int(fw * 0.35)
        pad_y = int(fh * 0.45)
        x1 = max(0, bbox["x"] - pad_x)
        y1 = max(0, bbox["y"] - pad_y)
        x2 = min(w, bbox["x"] + fw + pad_x)
        y2 = min(h, bbox["y"] + fh + pad_y)

        orig_crop = cv2.resize(orig_bgr[y1:y2, x1:x2], (512, 512))
        aged_512 = cv2.resize(aged_bgr, (512, 512))

        # Map landmarks to crop space
        pts = np.array([[int(lm["x"] * w), int(lm["y"] * h)] for lm in landmarks])

        m = np.zeros((512, 512), dtype=np.uint8)
        cv2.fillPoly(m, [jaw_pts], 255)
        face_mask = cv2.GaussianBlur(m.astype(np.float32), (31, 31), 0) / 255.0

        alpha = face_mask * blend_strength
        blended = orig_crop * (1.0 - alpha[:, :, np.newaxis]) + aged_512 * alpha[:, :, np.newaxis]
        return np.clip(blended, 0, 255).astype(np.uint8)

    def _age_face_opencv(
        self,
        img_bgr: np.ndarray,
        years: int,
        session_id: str,
        landmarks: Optional[List[Dict[str, float]]],
        bbox: Optional[Dict[str, int]],
    ) -> str:
        """Landmark-guided OpenCV fallback (NOT a GAN)."""
        if landmarks is not None and bbox is not None:
            return self._age_face(img_bgr, years, session_id, landmarks, bbox)
        return self._age_face_no_landmarks(img_bgr, years, session_id)

    def _save_progression_image(self, pil_img: Image.Image, years: int, session_id: str) -> str:
        out_dir = Path(UPLOAD_DIR) / "progressions" / session_id
        out_dir.mkdir(parents=True, exist_ok=True)
        out_path = out_dir / f"progression_{years}yr.png"
        pil_img.save(str(out_path), quality=95)
        return str(out_path)

    def _crop_face(self, img_bgr: np.ndarray, bbox: Dict) -> np.ndarray:
        h, w = img_bgr.shape[:2]
        fw, fh = bbox["w"], bbox["h"]
        pad_x = int(fw * 0.35)
        pad_y = int(fh * 0.45)
        x1 = max(0, bbox["x"] - pad_x)
        y1 = max(0, bbox["y"] - pad_y)
        x2 = min(w, bbox["x"] + fw + pad_x)
        y2 = min(h, bbox["y"] + fh + pad_y)
        return img_bgr[y1:y2, x1:x2]

    # ──────────────────────────────────────────────────────────────────────────
    # MAIN AGING PIPELINE (with landmarks)
    # ──────────────────────────────────────────────────────────────────────────
    def _age_face(
        self,
        img_bgr: np.ndarray,
        years: int,
        session_id: str,
        landmarks: List[Dict[str, float]],
        bbox: Dict[str, int],
    ) -> str:
        # Downscale huge portraits so wrinkle/grey strokes stay face-relative and
        # +20 vs +30 differences remain visible in the UI crop.
        work = img_bgr
        work_bbox = dict(bbox)
        max_side = 1400
        oh, ow = work.shape[:2]
        scale = min(1.0, max_side / float(max(oh, ow)))
        if scale < 1.0:
            work = cv2.resize(
                work,
                (max(1, int(ow * scale)), max(1, int(oh * scale))),
                interpolation=cv2.INTER_AREA,
            )
            work_bbox = {
                "x": int(bbox["x"] * scale),
                "y": int(bbox["y"] * scale),
                "w": max(1, int(bbox["w"] * scale)),
                "h": max(1, int(bbox["h"] * scale)),
            }

        h, w = work.shape[:2]

        # Wide gaps so each milestone is obviously older than the last.
        intensity = {
            5: 0.22,
            10: 0.40,
            20: 0.58,
            30: 1.0,
        }.get(int(years), min(max(years, 1) / 30.0, 1.0))

        pts = np.array([[int(lm["x"] * w), int(lm["y"] * h)] for lm in landmarks])
        result = work.copy()

        result = self._apply_skin_tone_aging(result, pts, work_bbox, intensity, w, h)
        result = self._apply_wrinkle_synthesis(result, pts, work_bbox, intensity, w, h, session_id)
        result = self._apply_crows_feet(result, pts, intensity, w, h)
        result = self._apply_nasolabial_folds(result, pts, intensity, w, h)
        result = self._apply_undereye_aging(result, pts, intensity, w, h)
        result = self._apply_skin_roughness(result, pts, work_bbox, intensity, w, h, session_id)
        if intensity > 0.30:
            result = self._apply_age_spots(result, pts, work_bbox, intensity, session_id, w, h)
        result = self._apply_greying(result, pts, work_bbox, intensity, w, h, years=int(years))
        result = self._apply_forehead_aging(result, pts, work_bbox, intensity, w, h)
        result = self._apply_sagging(result, pts, work_bbox, intensity, w, h)
        # Extra senior pass — makes +30 obviously older than +20 on bearded faces
        if int(years) >= 30:
            result = self._apply_senior_boost(result, pts, work_bbox, w, h, session_id)

        fw, fh = work_bbox["w"], work_bbox["h"]
        pad_x = int(fw * 0.35)
        pad_y = int(fh * 0.45)
        x1 = max(0, work_bbox["x"] - pad_x)
        y1 = max(0, work_bbox["y"] - pad_y)
        x2 = min(w, work_bbox["x"] + fw + pad_x)
        y2 = min(h, work_bbox["y"] + fh + pad_y)
        final_crop = result[y1:y2, x1:x2]
        pil_img = Image.fromarray(cv2.cvtColor(final_crop, cv2.COLOR_BGR2RGB))
        return self._save_progression_image(pil_img, years, session_id)

    # ──────────────────────────────────────────────────────────────────────────
    # FALLBACK: No landmarks available
    # ──────────────────────────────────────────────────────────────────────────
    def _age_face_no_landmarks(self, img_bgr: np.ndarray, years: int, session_id: str) -> str:
        intensity = {
            5: 0.22,
            10: 0.40,
            20: 0.58,
            30: 1.0,
        }.get(int(years), min(max(years, 1) / 30.0, 1.0))
        result = img_bgr.copy()
        # Skin desaturation
        hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] *= max(0.0, 1.0 - intensity * 0.55)
        hsv[:, :, 0] = np.clip(hsv[:, :, 0] + intensity * 10, 0, 179)
        hsv[:, :, 2] = np.clip(hsv[:, :, 2] * (1.0 - intensity * 0.12), 0, 255)
        result = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)
        # Global sharpening for texture (stronger at later horizons)
        blurred = cv2.GaussianBlur(result, (0, 0), 3)
        result = cv2.addWeighted(result, 1.0 + intensity * 1.35, blurred, -intensity * 1.35, 0)
        pil_img = Image.fromarray(cv2.cvtColor(result, cv2.COLOR_BGR2RGB))
        return self._save_progression_image(pil_img, years, session_id)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 1: Structural Sagging (mesh deformation)
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_sagging(self, img, pts, bbox, intensity, w, h):
        """Warp jawline, jowls, mouth corners, and brow downward."""
        if intensity < 0.05 or len(pts) < 400:
            return img

        sag_x = np.meshgrid(np.arange(w), np.arange(h))[0].astype(np.float32)
        sag_y = np.meshgrid(np.arange(w), np.arange(h))[1].astype(np.float32)

        fh = bbox["h"]
        fw = bbox["w"]
        sag_max = int(fh * 0.14 * (intensity ** 0.9))
        narrow = int(fw * 0.055 * intensity)

        regions = []
        if len(pts) > 397:
            regions = [
                (pts[136],  int(fw * 0.17), sag_max,            0),
                (pts[365],  int(fw * 0.17), sag_max,            0),
                (pts[152],  int(fw * 0.20), int(sag_max * 1.1), 0),
                (pts[118],  int(fw * 0.13), int(sag_max * 0.6), -narrow),
                (pts[347],  int(fw * 0.13), int(sag_max * 0.6),  narrow),
            ]
        if len(pts) > 291:
            regions += [
                (pts[61],   int(fw * 0.09), int(sag_max * 0.45), 0),
                (pts[291],  int(fw * 0.09), int(sag_max * 0.45), 0),
            ]
        # Slight brow drop
        if intensity > 0.35 and len(pts) > 70:
            brow_sag = int(fh * 0.03 * intensity)
            for idx in [70, 63, 105, 66, 107, 336, 296, 334, 293, 300]:
                if idx < len(pts):
                    regions.append((pts[idx], int(fw * 0.08), brow_sag, 0))

        for (center_pt, r, dy, dx) in regions:
            cx, cy = int(center_pt[0]), int(center_pt[1])
            x_min, x_max = max(0, cx - r), min(w - 1, cx + r)
            y_min, y_max = max(0, cy - r), min(h - 1, cy + r)
            gx, gy = np.meshgrid(np.arange(x_min, x_max + 1), np.arange(y_min, y_max + 1))
            dist_sq = (gx - cx) ** 2 + (gy - cy) ** 2
            sigma = r / 2.0
            w_map = np.exp(-dist_sq / (2 * sigma ** 2)) * (dist_sq < r ** 2)
            sag_y[y_min:y_max + 1, x_min:x_max + 1] += w_map * dy
            sag_x[y_min:y_max + 1, x_min:x_max + 1] += w_map * dx

        sag_x = cv2.GaussianBlur(sag_x, (41, 41), 0)
        sag_y = cv2.GaussianBlur(sag_y, (41, 41), 0)
        return cv2.remap(img, sag_x, sag_y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 2: Skin Tone Aging
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_skin_tone_aging(self, img, pts, bbox, intensity, w, h):
        """Desaturate and shift hue toward sallow/yellow, darken slightly."""
        jaw_indices = [
            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
            397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
            172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
        ]
        jaw_pts = np.array([pts[i] for i in jaw_indices if i < len(pts)], dtype=np.int32)
        skin_mask = np.zeros((h, w), dtype=np.uint8)
        if len(jaw_pts) >= 3:
            cv2.fillPoly(skin_mask, [jaw_pts], 255)
        skin_mask = cv2.GaussianBlur(skin_mask, (61, 61), 0)
        s_norm = skin_mask.astype(np.float32) / 255.0

        hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
        # Stronger sallow/desat at later horizons so +20 and +30 diverge
        sat_drop = 1.0 - s_norm * intensity * 0.22
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * sat_drop, 0, 255)
        val_drop = 1.0 - s_norm * intensity * 0.08
        hsv[:, :, 2] = np.clip(hsv[:, :, 2] * val_drop, 0, 255)
        # Mild yellow/sallow hue shift on skin
        hsv[:, :, 0] = np.clip(hsv[:, :, 0] + s_norm * intensity * 4.0, 0, 179)
        result = cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)

        # Broken capillary redness on nose/cheeks at high intensity
        if intensity > 0.45:
            red_ids = [119, 120, 121, 47, 126, 348, 349, 350, 277, 4, 1]
            red_pts = np.array([pts[i] for i in red_ids if i < len(pts)], dtype=np.int32)
            if len(red_pts) > 0:
                red_mask = np.zeros((h, w), dtype=np.uint8)
                for rp in red_pts:
                    cv2.circle(red_mask, tuple(rp), int(w * 0.045), 255, -1)
                red_mask = cv2.GaussianBlur(red_mask, (51, 51), 0)
                red_a = (red_mask.astype(np.float32) / 255.0) * ((intensity - 0.45) * 0.30)
                rf = result.astype(np.float32)
                rf[:, :, 2] = np.clip(rf[:, :, 2] + red_a * 22, 0, 255)
                rf[:, :, 0] = np.clip(rf[:, :, 0] - red_a * 8, 0, 255)
                result = rf.astype(np.uint8)

        return result

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 3: Wrinkle Depth Synthesis (Difference of Gaussians)
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_wrinkle_synthesis(self, img, pts, bbox, intensity, w, h, session_id):
        """
        Safe skin texture enhancement using unsharp masking.
        Amplifies existing fine texture (pores, lines) within face mask only.
        The effect is subtle and scales with years_ahead.
        """
        if intensity < 0.10:
            return img

        jaw_indices = [
            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
            397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
            172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
        ]
        jaw_pts = np.array([pts[i] for i in jaw_indices if i < len(pts)], dtype=np.int32)
        face_mask = np.zeros((h, w), dtype=np.float32)
        if len(jaw_pts) >= 3:
            m8 = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(m8, [jaw_pts], 255)
            face_mask = cv2.GaussianBlur(m8.astype(np.float32), (51, 51), 0) / 255.0

        # Unsharp mask: enhance fine texture by adding back high-freq detail
        img_f = img.astype(np.float32)
        blur_r = cv2.GaussianBlur(img_f, (0, 0), sigmaX=2.5)
        detail = img_f - blur_r   # high-freq detail layer

        # Amplification: stronger at later horizons so +20 vs +30 stays readable
        amplify = 0.55 + intensity * 1.15
        texture_added = detail * amplify * face_mask[:, :, np.newaxis]
        result = np.clip(img_f + texture_added, 0, 255)
        return result.astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 4: Crow's Feet
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_crows_feet(self, img, pts, intensity, w, h):
        """Draw soft crow's feet radiating from eye corners using darkened streaks."""
        if intensity < 0.12:
            return img

        result = img.astype(np.float32)
        left_corner = pts[33] if len(pts) > 33 else None
        right_corner = pts[263] if len(pts) > 263 else None

        num_lines = max(1, min(6, int(intensity * 6.5)))
        line_len = int(w * 0.065 + w * 0.04 * intensity)
        fan_deg = 60.0
        strength = min(0.70, 0.18 + intensity * 0.55)

        crease_layer = np.zeros((h, w), dtype=np.float32)

        for corner, sign in [(left_corner, -1), (right_corner, 1)]:
            if corner is None:
                continue
            cx, cy = int(corner[0]), int(corner[1])
            for i in range(num_lines):
                ang = -(fan_deg / 2) + i * (fan_deg / max(1, num_lines - 1))
                rad = np.radians(ang)
                ex = cx + sign * int(line_len * np.cos(rad))
                ey = cy + int(line_len * np.sin(rad))
                thick = max(1, int(w * 0.0035))
                cv2.line(crease_layer, (cx, cy), (ex, ey), strength, thick)

        k = max(5, int(w * 0.025) | 1)
        crease_blur = cv2.GaussianBlur(crease_layer, (k, k), 0)
        shadow = 1.0 - crease_blur * 0.60
        for c in range(3):
            result[:, :, c] *= shadow
        return np.clip(result, 0, 255).astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 5: Nasolabial Folds (smile lines)
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_nasolabial_folds(self, img, pts, intensity, w, h):
        """Deepen the nasolabial fold crease on each side of nose to mouth."""
        if intensity < 0.10:
            return img

        result = img.astype(np.float32)
        crease = np.zeros((h, w), dtype=np.float32)

        left_path  = [102, 203, 206, 216, 57]
        right_path = [331, 423, 426, 436, 287]

        fold_str = min(0.70, 0.16 + intensity * 0.55)
        thick = max(2, int(w * 0.012))

        for path in [left_path, right_path]:
            fold_pts = [pts[i] for i in path if i < len(pts)]
            if len(fold_pts) >= 2:
                arr = np.array(fold_pts, dtype=np.int32)
                cv2.polylines(crease, [arr], False, fold_str, thick)

        k = max(7, int(w * 0.038) | 1)
        crease = cv2.GaussianBlur(crease, (k, k), 0)
        shadow = 1.0 - crease * 0.55
        for c in range(3):
            result[:, :, c] *= shadow
        return np.clip(result, 0, 255).astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 6: Under-eye Bags + Dark Circles
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_undereye_aging(self, img, pts, intensity, w, h):
        """Dark circles, puffiness, and hollow appearance under eyes."""
        if intensity < 0.15:
            return img

        result = img.copy().astype(np.float32)
        under_left  = [116, 123, 147, 213, 192, 187, 143, 111]
        under_right = [345, 352, 376, 433, 416, 411, 372, 340]

        bag_strength = min(0.70, (intensity - 0.15) / 0.85 * 0.70)

        for region_ids in [under_left, under_right]:
            region_pts = np.array([pts[i] for i in region_ids if i < len(pts)], dtype=np.int32)
            if len(region_pts) < 3:
                continue
            bag_mask = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(bag_mask, [region_pts], 255)
            # Use a soft Gaussian blur to blend, no vertical dilation to prevent vertical bands
            bag_mask = cv2.GaussianBlur(bag_mask, (25, 25), 0)
            
            # Darken the existing skin pixels (up to 25% darkening) for a natural shadow look
            alpha = (bag_mask.astype(np.float32) / 255.0) * 0.25 * bag_strength
            result = result * (1.0 - alpha[:, :, np.newaxis])

        return np.clip(result, 0, 255).astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 7: Skin Roughness Noise
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_skin_roughness(self, img, pts, bbox, intensity, w, h, session_id):
        """Add multi-scale noise only on face skin region."""
        if intensity < 0.12:
            return img

        jaw_indices = [
            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
            397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
            172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
        ]
        jaw_pts = np.array([pts[i] for i in jaw_indices if i < len(pts)], dtype=np.int32)
        skin_mask = np.zeros((h, w), dtype=np.float32)
        if len(jaw_pts) >= 3:
            m = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(m, [jaw_pts], 1)
            skin_mask = cv2.GaussianBlur(m.astype(np.float32), (31, 31), 0)

        seed = int(hash(session_id) % 99991)
        rng = np.random.default_rng(seed=seed)

        n_fine   = rng.normal(0, 1, (h, w)).astype(np.float32)

        n_fine   = rng.normal(0, 1, (h, w)).astype(np.float32)
        n_med    = cv2.resize(rng.normal(0, 1, (h // 3, w // 3)).astype(np.float32), (w, h))
        n_coarse = cv2.resize(rng.normal(0, 1, (h // 7, w // 7)).astype(np.float32), (w, h))
        noise    = (n_fine * 0.5 + n_med * 0.33 + n_coarse * 0.17)
        noise    = cv2.GaussianBlur(noise, (3, 3), 0)

        strength = intensity * 8.0
        noise_applied = noise * strength * skin_mask
        result = np.clip(img.astype(np.float32) + np.dstack([noise_applied] * 3), 0, 255)
        return result.astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 8: Age Spots / Hyperpigmentation
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_age_spots(self, img, pts, bbox, intensity, session_id, w, h):
        """Place realistic soft liver spots on cheeks and forehead."""
        result = img.copy()
        rng = random.Random(hash(session_id) % 99991)

        cheek_ids    = [117, 118, 142, 50, 346, 347, 371, 280, 101, 330, 207, 427]
        forehead_ids = [10, 151, 9, 8, 107, 336, 104, 333]
        nose_ids     = [4, 5, 1, 2, 3]

        t = max(0.0, (intensity - 0.25) / 0.75)
        num_cheek    = int(12 * t)
        num_forehead = int(7 * t)
        num_nose     = int(3 * t) if intensity > 0.55 else 0

        for region_ids, count in [(cheek_ids, num_cheek), (forehead_ids, num_forehead), (nose_ids, num_nose)]:
            for _ in range(count):
                idx = rng.choice(region_ids)
                if idx >= len(pts):
                    continue
                cx, cy = pts[idx]
                cx += rng.randint(-int(w * 0.04), int(w * 0.04))
                cy += rng.randint(-int(h * 0.03), int(h * 0.03))
                spot_r = rng.randint(int(w * 0.007), int(w * 0.020))

                spot_mask = np.zeros((h, w), dtype=np.uint8)
                for _ in range(4):
                    rx = int(spot_r * rng.uniform(0.5, 1.0))
                    ry = int(spot_r * rng.uniform(0.4, 0.85))
                    ang = rng.randint(0, 180)
                    ox = rng.randint(-spot_r // 3, spot_r // 3)
                    oy = rng.randint(-spot_r // 3, spot_r // 3)
                    cv2.ellipse(spot_mask, (cx + ox, cy + oy), (max(1, rx), max(1, ry)), ang, 0, 360, 255, -1)

                ksize = max(7, spot_r | 1)
                spot_mask = cv2.GaussianBlur(spot_mask, (ksize, ksize), 0)
                alpha = (spot_mask.astype(np.float32) / 255.0) * (0.18 * intensity)
                spot_color = np.array([60, 72, 98], dtype=np.float32)  # subtle warm brown
                result = (result.astype(np.float32) * (1.0 - alpha[:, :, np.newaxis])
                          + spot_color * alpha[:, :, np.newaxis]).astype(np.uint8)

        return result

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 9: Hair & Eyebrow Greying
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_greying(self, img, pts, bbox, intensity, w, h, years: int = 20):
        """Progressive greying: brows → temples → scalp → beard (beard is key for men)."""
        result = img.copy().astype(np.float32)
        # Discrete targets so +20 and +30 read as different ages without white-wash.
        hair_target = {5: 0.12, 10: 0.24, 20: 0.40, 30: 0.78}.get(years, intensity * 0.7)
        beard_target = {5: 0.10, 10: 0.22, 20: 0.38, 30: 0.72}.get(years, intensity * 0.65)
        brow_target = {5: 0.15, 10: 0.30, 20: 0.50, 30: 0.85}.get(years, intensity)

        # Eyebrow greying
        eb_mask = np.zeros((h, w), dtype=np.uint8)
        left_eb_ids  = [70, 63, 105, 66, 107, 55, 65]
        right_eb_ids = [300, 293, 334, 296, 336, 285, 295]
        left_eb  = np.array([pts[i] for i in left_eb_ids  if i < len(pts)], dtype=np.int32)
        right_eb = np.array([pts[i] for i in right_eb_ids if i < len(pts)], dtype=np.int32)
        thick = max(3, int(w * 0.010))
        if len(left_eb)  > 1: cv2.polylines(eb_mask, [left_eb],  False, 255, thick)
        if len(right_eb) > 1: cv2.polylines(eb_mask, [right_eb], False, 255, thick)
        eb_mask = cv2.GaussianBlur(eb_mask, (11, 11), 0)

        grey_frac = brow_target
        eb_alpha  = (eb_mask.astype(np.float32) / 255.0) * grey_frac

        # Convert to grayscale for luminance thresholding
        grey_img  = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32)
        
        # Only apply eyebrow greying to dark eyebrow hair pixels
        eb_hair_mask = (grey_img < 105).astype(np.float32)
        eb_alpha = eb_alpha * eb_hair_mask

        hsv = cv2.cvtColor(result.astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
        hsv[:, :, 1] = np.clip(hsv[:, :, 1] * (1.0 - eb_alpha * 0.80), 0, 255)
        hsv[:, :, 2] = np.clip(hsv[:, :, 2] + eb_alpha * (18.0 + years * 0.6), 0, 255)
        result = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)

        # Hair greying (temple-biased)
        hair_mask = np.zeros((h, w), dtype=np.uint8)
        if len(pts) > 338:
            forehead_top = pts[10]
            hair_h = int(bbox["h"] * 0.65)
            x1_h, y1_h = pts[109][0], pts[109][1]
            x2_h, y2_h = pts[338][0], pts[338][1]
            hair_poly = np.array([
                [x1_h - int(bbox["w"] * 0.28), y1_h],
                [x1_h - int(bbox["w"] * 0.28), max(0, y1_h - hair_h)],
                [x2_h + int(bbox["w"] * 0.28), max(0, y2_h - hair_h)],
                [x2_h + int(bbox["w"] * 0.28), y2_h],
                [forehead_top[0], forehead_top[1]]
            ], dtype=np.int32)
            cv2.fillPoly(hair_mask, [hair_poly], 255)
            # Temple patches (only 127 and 356, removed cheek points 162/389 to avoid facial grey smudging)
            # Reduced radius to bbox["w"] * 0.10 to stay strictly in the hair region.
            for tidx in [127, 356, 162, 389]:
                if tidx < len(pts):
                    cv2.circle(hair_mask, tuple(pts[tidx]), int(bbox["w"] * (0.12 + intensity * 0.06)), 255, -1)
            hair_mask = cv2.GaussianBlur(hair_mask, (31, 31), 0)

        # Build face skin mask to protect the face from bleeding greyness
        jaw_indices = [
            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
            397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
            172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109
        ]
        jaw_pts = np.array([pts[i] for i in jaw_indices if i < len(pts)], dtype=np.int32)
        face_mask = np.zeros((h, w), dtype=np.float32)
        if len(jaw_pts) >= 3:
            m = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(m, [jaw_pts], 255)
            face_mask = cv2.GaussianBlur(m.astype(np.float32), (15, 15), 0) / 255.0

        hair_alpha = (hair_mask.astype(np.float32) / 255.0) * hair_target
        # Scalp only — never paint forehead/cheeks
        hair_pixel_mask = (grey_img < 140).astype(np.float32)
        hair_alpha = np.clip(hair_alpha * (1.0 - face_mask) * hair_pixel_mask, 0.0, 1.0)

        # Keep hair texture; lift toward silver, not pure white
        hair_grey_toned = np.clip(grey_img * 0.78 + (35 + years * 1.6), 0, 255)
        hair_grey_3d = np.dstack([hair_grey_toned] * 3)
        result = result * (1.0 - hair_alpha[:, :, np.newaxis]) + hair_grey_3d * hair_alpha[:, :, np.newaxis]

        # Beard / mustache — biggest visible cue between +20 and +30 for bearded faces
        beard_mask = np.zeros((h, w), dtype=np.uint8)
        # Lower-face / chin / mustache only (avoid cheeks & forehead)
        beard_ids = [
            152, 377, 400, 378, 379, 365, 397, 288, 361, 323,
            148, 176, 149, 150, 136, 172, 58, 132,
            57, 186, 92, 165, 167, 164, 393, 391, 322, 410, 287,
            61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291,
            17, 18, 200, 199, 175,
        ]
        beard_pts = np.array([pts[i] for i in beard_ids if i < len(pts)], dtype=np.int32)
        if len(beard_pts) >= 3:
            hull = cv2.convexHull(beard_pts)
            cv2.fillPoly(beard_mask, [hull], 255)
            # Soften edges only — no big dilate (that was whitening cheeks)
            beard_mask = cv2.GaussianBlur(beard_mask, (15, 15), 0)

            # Salt-and-pepper beards are mid-grey already — use sat+value, not only dark pixels
            hsv_b = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
            sat, val = hsv_b[:, :, 1], hsv_b[:, :, 2]
            beard_hair = np.clip((70.0 - sat) / 70.0, 0.0, 1.0) * np.clip((175.0 - val) / 100.0, 0.0, 1.0)
            beard_alpha = np.clip((beard_mask.astype(np.float32) / 255.0) * beard_target * beard_hair, 0.0, 1.0)

            beard_grey = np.clip(grey_img * 0.70 + (50 + years * 2.0), 0, 255)
            beard_grey_3d = np.dstack([beard_grey] * 3)
            result = result * (1.0 - beard_alpha[:, :, np.newaxis]) + beard_grey_3d * beard_alpha[:, :, np.newaxis]

        return np.clip(result, 0, 255).astype(np.uint8)

    def _apply_senior_boost(self, img, pts, bbox, w, h, session_id):
        """+30-only boost: deeper lines + more silver beard/hair, without warping the neck."""
        result = img.copy()
        result = self._apply_wrinkle_synthesis(result, pts, bbox, 1.05, w, h, session_id + "_senior")
        result = self._apply_crows_feet(result, pts, 0.95, w, h)
        result = self._apply_nasolabial_folds(result, pts, 0.95, w, h)
        result = self._apply_undereye_aging(result, pts, 0.90, w, h)
        # Skip extra sagging here — a second warp caused stretched chin/neck artifacts

        grey_img = cv2.cvtColor(result, cv2.COLOR_BGR2GRAY).astype(np.float32)
        hsv = cv2.cvtColor(result, cv2.COLOR_BGR2HSV).astype(np.float32)
        sat, val = hsv[:, :, 1], hsv[:, :, 2]

        beard_mask = np.zeros((h, w), dtype=np.uint8)
        beard_ids = [
            152, 377, 400, 378, 379, 365, 397, 288, 361, 323,
            148, 176, 149, 150, 136, 172, 58, 132,
            57, 186, 92, 165, 167, 164, 393, 391, 322, 410, 287,
            61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 17, 18, 200,
        ]
        beard_pts = np.array([pts[i] for i in beard_ids if i < len(pts)], dtype=np.int32)
        if len(beard_pts) >= 3:
            cv2.fillPoly(beard_mask, [cv2.convexHull(beard_pts)], 255)
            beard_mask = cv2.GaussianBlur(beard_mask, (21, 21), 0)
            hair_like = np.clip((80.0 - sat) / 80.0, 0.0, 1.0) * np.clip((175.0 - val) / 100.0, 0.0, 1.0)
            alpha = np.clip((beard_mask.astype(np.float32) / 255.0) * 0.42 * hair_like, 0.0, 1.0)
            silver = np.clip(grey_img * 0.70 + 78, 0, 255)
            silver3 = np.dstack([silver] * 3)
            result = result.astype(np.float32) * (1.0 - alpha[:, :, np.newaxis]) + silver3 * alpha[:, :, np.newaxis]

        jaw_indices = [
            10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288,
            397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136,
            172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
        ]
        jaw_pts = np.array([pts[i] for i in jaw_indices if i < len(pts)], dtype=np.int32)
        if len(jaw_pts) >= 3:
            skin = np.zeros((h, w), dtype=np.uint8)
            cv2.fillPoly(skin, [jaw_pts], 255)
            skin = cv2.GaussianBlur(skin, (41, 41), 0).astype(np.float32) / 255.0
            hsv2 = cv2.cvtColor(np.clip(result, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
            hsv2[:, :, 1] *= (1.0 - skin * 0.12)
            hsv2[:, :, 2] *= (1.0 - skin * 0.04)
            result = cv2.cvtColor(np.clip(hsv2, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR).astype(np.float32)

        return np.clip(result, 0, 255).astype(np.uint8)

    # ──────────────────────────────────────────────────────────────────────────
    # STEP 10: Forehead Volume Loss
    # ──────────────────────────────────────────────────────────────────────────
    def _apply_forehead_aging(self, img, pts, bbox, intensity, w, h):
        """Darken and slightly flatten the forehead region."""
        if intensity < 0.20:
            return img

        forehead_ids = [10, 338, 297, 332, 284, 251, 21, 54, 103, 67, 109, 151, 9, 8]
        fh_pts = np.array([pts[i] for i in forehead_ids if i < len(pts)], dtype=np.int32)
        if len(fh_pts) < 3:
            return img

        # Use convex hull to sort the points and avoid a self-intersecting polygon
        hull = cv2.convexHull(fh_pts)

        fh_mask = np.zeros((h, w), dtype=np.uint8)
        cv2.fillPoly(fh_mask, [hull], 255)
        fh_mask = cv2.GaussianBlur(fh_mask, (51, 51), 0)
        fh_norm = fh_mask.astype(np.float32) / 255.0

        result = img.astype(np.float32)
        dark_strength = (intensity - 0.20) * 0.32
        for c in range(3):
            result[:, :, c] = np.clip(result[:, :, c] * (1.0 - fh_norm * dark_strength), 0, 255)

        return result.astype(np.uint8)
