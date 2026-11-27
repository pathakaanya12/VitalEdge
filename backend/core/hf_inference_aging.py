"""
SmartAge AI - Hugging Face Inference API Face Aging Engine
==========================================================
Ages faces using Hugging Face's free Inference API (cloud GPU).
No local GPU needed — sends the image + prompt to HF's servers.

Uses the existing HF_API_TOKEN from .env (free tier: ~30 req/hour).
"""
import os
import io
import base64
import logging
from typing import Optional
from PIL import Image

logger = logging.getLogger(__name__)

# HF Inference API endpoint for image-to-image
_HF_IMG2IMG_URL = "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-xl-refiner-1.0"
# Fallback model (lighter, faster)
_HF_IMG2IMG_FALLBACK_URL = "https://api-inference.huggingface.co/models/runwayml/stable-diffusion-v1-5"


class HfInferenceFaceAger:
    """Age a face using Hugging Face's free Inference API (cloud GPU)."""

    def __init__(self):
        self.api_token = os.getenv("HF_API_TOKEN")
        self._enabled = bool(self.api_token and self.api_token.strip())
        self.load_error: Optional[str] = None
        if not self._enabled:
            self.load_error = "HF_API_TOKEN is not set in .env"
            logger.warning("HF_API_TOKEN is not set, Hugging Face Inference aging disabled.")

    @property
    def available(self) -> bool:
        return self._enabled

    def age_face(self, img_path: str, target_age: int) -> Optional[Image.Image]:
        """
        Send a face image to HF Inference API for age transformation.
        Returns a PIL Image on success, or None on failure.
        """
        if not self.available:
            logger.error("HF Inference API not configured (missing HF_API_TOKEN).")
            return None

        import requests

        prompt = (
            f"A highly detailed photorealistic portrait of a {target_age}-year-old person, "
            f"realistic aged skin with natural wrinkles, fine lines, age spots, "
            f"slightly grey or white hair, same identity and expression, "
            f"natural lighting, high quality photograph"
        )

        negative_prompt = (
            "cartoon, anime, illustration, painting, drawing, sketch, "
            "deformed, ugly, blurry, low quality, watermark, text, "
            "extra fingers, extra limbs, disfigured"
        )

        headers = {
            "Authorization": f"Bearer {self.api_token}",
        }

        # Read and encode the input image
        try:
            with open(img_path, "rb") as f:
                img_bytes = f.read()
        except Exception as e:
            logger.error(f"Failed to read input image for HF API: {e}")
            return None

        # HF Inference API for image-to-image
        # Use the "image-to-image" task endpoint
        api_url = "https://api-inference.huggingface.co/models/timbrooks/instruct-pix2pix"

        # Determine editing strength based on age difference
        if target_age <= 45:
            guidance = 1.2
            image_guidance = 1.5
        elif target_age <= 55:
            guidance = 1.4
            image_guidance = 1.4
        elif target_age <= 65:
            guidance = 1.6
            image_guidance = 1.3
        elif target_age <= 75:
            guidance = 1.8
            image_guidance = 1.2
        else:
            guidance = 2.0
            image_guidance = 1.1

        edit_prompt = (
            f"Make this person look {target_age} years old. "
            f"Add realistic wrinkles, fine lines, slightly sagging skin, "
            f"grey hair at temples. Keep the same identity, clothing and background."
        )

        payload = {
            "inputs": edit_prompt,
            "parameters": {
                "guidance_scale": guidance,
                "image_guidance_scale": image_guidance,
                "num_inference_steps": 20,
                "negative_prompt": negative_prompt,
            }
        }

        try:
            logger.info(
                f"Calling HF Inference API (instruct-pix2pix, target_age={target_age}, "
                f"guidance={guidance})..."
            )

            # Send image as file upload with JSON parameters
            img_b64 = base64.b64encode(img_bytes).decode("utf-8")
            payload["image"] = img_b64

            import json
            resp = requests.post(
                api_url,
                headers=headers,
                json=payload,
                timeout=120,
            )

            if resp.status_code == 503:
                # Model is loading, wait and retry once
                wait_time = resp.json().get("estimated_time", 30)
                logger.info(f"HF model loading, waiting {wait_time:.0f}s...")
                import time
                time.sleep(min(wait_time, 60))
                resp = requests.post(
                    api_url,
                    headers=headers,
                    json=payload,
                    timeout=120,
                )

            if resp.status_code != 200:
                error_msg = resp.text[:500]
                logger.error(f"HF Inference API error ({resp.status_code}): {error_msg}")

                # Fallback: try a simple text-to-image approach if img2img fails
                logger.info("Trying fallback HF text-to-image approach...")
                return self._fallback_text2img(img_bytes, target_age, headers)

            # Parse response — HF returns the image directly as bytes
            result_img = Image.open(io.BytesIO(resp.content))
            logger.info(f"HF Inference API succeeded: {result_img.size}")
            return result_img

        except Exception as e:
            logger.error(f"HF Inference API call failed: {e}", exc_info=True)
            return None

    def _fallback_text2img(
        self, img_bytes: bytes, target_age: int, headers: dict
    ) -> Optional[Image.Image]:
        """Fallback: use a simpler text-to-image approach if instruct-pix2pix is unavailable."""
        import requests

        api_url = "https://api-inference.huggingface.co/models/runwayml/stable-diffusion-v1-5"

        prompt = (
            f"A highly detailed photorealistic portrait photograph of a "
            f"{target_age}-year-old person, natural wrinkles, grey hair, "
            f"age spots, realistic skin texture, natural lighting, "
            f"high quality, 8k, detailed face"
        )

        payload = {
            "inputs": prompt,
            "parameters": {
                "num_inference_steps": 25,
                "guidance_scale": 7.5,
            }
        }

        try:
            resp = requests.post(
                api_url,
                headers=headers,
                json=payload,
                timeout=120,
            )

            if resp.status_code == 200:
                result_img = Image.open(io.BytesIO(resp.content))
                logger.info(f"HF fallback text2img succeeded: {result_img.size}")
                return result_img

            logger.error(f"HF fallback also failed ({resp.status_code}): {resp.text[:300]}")
            return None
        except Exception as e:
            logger.error(f"HF fallback text2img failed: {e}")
            return None
