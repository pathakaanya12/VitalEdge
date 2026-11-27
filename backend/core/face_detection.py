"""
Aegis AI - Face Detection Module
Uses MediaPipe Face Mesh to detect and validate faces in uploaded images.
"""
import cv2
import numpy as np
import mediapipe as mp
from typing import Optional, Tuple, Dict, Any


class FaceDetector:
    """MediaPipe-based face detection and landmark extraction."""

    def __init__(self):
        self.mp_face_mesh = mp.solutions.face_mesh
        self.mp_face_detection = mp.solutions.face_detection
        self.mp_drawing = mp.solutions.drawing_utils
        self.mp_drawing_styles = mp.solutions.drawing_styles

        self.face_mesh = self.mp_face_mesh.FaceMesh(
            static_image_mode=True,
            max_num_faces=1,
            refine_landmarks=True,
            min_detection_confidence=0.5,
            min_tracking_confidence=0.5,
        )
        self.face_detection = self.mp_face_detection.FaceDetection(
            model_selection=1,
            min_detection_confidence=0.5,
        )

    def detect_face(self, img_bgr: np.ndarray) -> Dict[str, Any]:
        """
        Detect face in image.
        Returns dict with: detected (bool), bbox, landmarks, confidence.
        """
        img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
        h, w = img_bgr.shape[:2]

        result = {
            "detected": False,
            "bbox": None,
            "landmarks": None,
            "confidence": 0.0,
            "num_faces": 0,
        }

        # Use face detection for bbox
        det_results = self.face_detection.process(img_rgb)
        if det_results.detections:
            result["num_faces"] = len(det_results.detections)
            detection = det_results.detections[0]
            result["confidence"] = detection.score[0]
            bbox = detection.location_data.relative_bounding_box
            result["bbox"] = {
                "x": max(0, int(bbox.xmin * w)),
                "y": max(0, int(bbox.ymin * h)),
                "w": int(bbox.width * w),
                "h": int(bbox.height * h),
            }
            result["detected"] = True

        # Use face mesh for landmarks
        mesh_results = self.face_mesh.process(img_rgb)
        if mesh_results.multi_face_landmarks:
            landmarks = mesh_results.multi_face_landmarks[0].landmark
            result["landmarks"] = [
                {"x": lm.x, "y": lm.y, "z": lm.z}
                for lm in landmarks
            ]

        return result

    def get_face_crop(
        self, img_bgr: np.ndarray, bbox: Dict, padding: float = 0.25
    ) -> Optional[np.ndarray]:
        """Crop face region with padding."""
        if bbox is None:
            return None
        h, w = img_bgr.shape[:2]
        x, y, fw, fh = bbox["x"], bbox["y"], bbox["w"], bbox["h"]
        pad_x = int(fw * padding)
        pad_y = int(fh * padding)
        x1 = max(0, x - pad_x)
        y1 = max(0, y - pad_y)
        x2 = min(w, x + fw + pad_x)
        y2 = min(h, y + fh + pad_y)
        return img_bgr[y1:y2, x1:x2]

    def draw_landmarks(self, img_bgr: np.ndarray, landmarks_raw) -> np.ndarray:
        """Draw face mesh landmarks on image."""
        img_copy = img_bgr.copy()
        if landmarks_raw:
            self.mp_drawing.draw_landmarks(
                image=img_copy,
                landmark_list=landmarks_raw,
                connections=self.mp_face_mesh.FACEMESH_TESSELATION,
                landmark_drawing_spec=None,
                connection_drawing_spec=self.mp_drawing_styles.get_default_face_mesh_tesselation_style(),
            )
        return img_copy

    # Alias for compatibility
    detect = detect_face

    def close(self):
        self.face_mesh.close()
        self.face_detection.close()
