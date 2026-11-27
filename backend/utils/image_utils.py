"""
Aegis AI - Image Utility Functions
"""
import cv2
import numpy as np
from PIL import Image
from pathlib import Path
import base64
import io


def load_image_cv2(image_path: str) -> np.ndarray:
    """Load image using OpenCV (BGR format)."""
    img = cv2.imread(image_path)
    if img is None:
        raise ValueError(f"Could not load image from {image_path}")
    return img


def load_image_pil(image_path: str) -> Image.Image:
    """Load image using PIL (RGB format)."""
    return Image.open(image_path).convert("RGB")


def pil_to_cv2(pil_img: Image.Image) -> np.ndarray:
    """Convert PIL image to OpenCV BGR format."""
    return cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)


def cv2_to_pil(cv2_img: np.ndarray) -> Image.Image:
    """Convert OpenCV BGR image to PIL RGB image."""
    return Image.fromarray(cv2.cvtColor(cv2_img, cv2.COLOR_BGR2RGB))


def resize_image(img: np.ndarray, target_size: int = 224) -> np.ndarray:
    """Resize image to square target size."""
    return cv2.resize(img, (target_size, target_size))


def normalize_image(img: np.ndarray) -> np.ndarray:
    """Normalize image to [0, 1] range."""
    return img.astype(np.float32) / 255.0


def image_to_base64(image_path: str) -> str:
    """Convert image file to base64 string."""
    with open(image_path, "rb") as f:
        return base64.b64encode(f.read()).decode("utf-8")


def pil_to_base64(pil_img: Image.Image, fmt: str = "PNG") -> str:
    """Convert PIL image to base64 string."""
    buffer = io.BytesIO()
    pil_img.save(buffer, format=fmt)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def base64_to_pil(b64_str: str) -> Image.Image:
    """Convert base64 string to PIL image."""
    img_bytes = base64.b64decode(b64_str)
    return Image.open(io.BytesIO(img_bytes)).convert("RGB")


def validate_image_file(file_path: str, max_size_mb: int = 10) -> bool:
    """Validate image file existence and size."""
    path = Path(file_path)
    if not path.exists():
        return False
    size_mb = path.stat().st_size / (1024 * 1024)
    return size_mb <= max_size_mb


def crop_face_region(img: np.ndarray, bbox: dict, padding: float = 0.2) -> np.ndarray:
    """Crop face region with padding from image."""
    h, w = img.shape[:2]
    x, y, fw, fh = bbox["x"], bbox["y"], bbox["w"], bbox["h"]
    pad_x = int(fw * padding)
    pad_y = int(fh * padding)
    x1 = max(0, x - pad_x)
    y1 = max(0, y - pad_y)
    x2 = min(w, x + fw + pad_x)
    y2 = min(h, y + fh + pad_y)
    return img[y1:y2, x1:x2]
