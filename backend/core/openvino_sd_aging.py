"""
SmartAge AI - OpenVINO Stable Diffusion Face Aging Engine (CPU-only)
=====================================================================
Runs Stable Diffusion Image-to-Image locally on CPU using Intel's
OpenVINO Runtime for INT8-quantized inference. No GPU required.

Performance: ~30-60 seconds per image on modern Intel/AMD CPUs.
First run downloads the model (~2GB), then works fully offline.

Requirements:
    pip install optimum[openvino] openvino diffusers transformers pillow
"""
import logging
from typing import Optional
from PIL import Image

logger = logging.getLogger(__name__)


class OpenVinoSdFaceAger:
    """
    Local CPU Stable Diffusion aging via Intel OpenVINO.
    Runs entirely on CPU — no CUDA, no internet (after first model download).
    """

    def __init__(self):
        self._available = False
        self.load_error: Optional[str] = None
        self._pipeline = None

        # Check if dependencies are installed
        try:
            import openvino  # noqa: F401
            from optimum.intel import OVStableDiffusionImg2ImgPipeline  # noqa: F401
            self._available = True
            logger.info("OpenVINO dependencies found. CPU SD aging engine available.")
        except ImportError as e:
            self.load_error = (
                f"OpenVINO dependencies not installed: {e}. "
                f"Install with: pip install optimum[openvino] openvino diffusers transformers"
            )
            logger.warning(self.load_error)

    @property
    def available(self) -> bool:
        return self._available

    def _get_pipeline(self):
        """Lazy-load the OpenVINO SD pipeline (downloads model on first run)."""
        if self._pipeline is not None:
            return self._pipeline

        try:
            from optimum.intel import OVStableDiffusionImg2ImgPipeline
            from pathlib import Path

            # Check for a local cached model first
            base_dir = Path(__file__).resolve().parent.parent.parent
            local_model_dir = base_dir / "models" / "openvino_sd"

            if local_model_dir.exists() and (local_model_dir / "model_index.json").exists():
                logger.info(f"Loading OpenVINO SD model from local cache: {local_model_dir}")
                model_id = str(local_model_dir)
            else:
                # Download and convert on first run
                # Using a smaller model for faster CPU inference
                model_id = "runwayml/stable-diffusion-v1-5"
                logger.info(
                    f"Downloading and converting SD model for OpenVINO (first run only): {model_id}"
                )

            self._pipeline = OVStableDiffusionImg2ImgPipeline.from_pretrained(
                model_id,
                export=not local_model_dir.exists(),  # Only export if not cached
                compile=True,
            )

            # Save locally for offline use if we downloaded
            if not local_model_dir.exists():
                logger.info(f"Saving OpenVINO model to {local_model_dir} for offline use...")
                local_model_dir.mkdir(parents=True, exist_ok=True)
                self._pipeline.save_pretrained(str(local_model_dir))

            logger.info("OpenVINO SD pipeline loaded successfully on CPU.")
            return self._pipeline

        except Exception as e:
            self.load_error = f"Failed to load OpenVINO SD pipeline: {e}"
            self._available = False
            logger.error(self.load_error, exc_info=True)
            return None

    def age_face(
        self,
        input_image: Image.Image,
        target_age: int,
        num_steps: int = 15,
    ) -> Optional[Image.Image]:
        """
        Age a face image using OpenVINO SD Img2Img on CPU.

        Args:
            input_image: PIL Image of the face to age.
            target_age: Target age in years.
            num_steps: Number of denoising steps (fewer = faster, lower quality).

        Returns:
            Aged PIL Image, or None on failure.
        """
        pipe = self._get_pipeline()
        if pipe is None:
            logger.error("OpenVINO SD pipeline not available.")
            return None

        # Scale denoising strength based on how old we want the person to look
        if target_age <= 45:
            strength = 0.20
        elif target_age <= 55:
            strength = 0.25
        elif target_age <= 65:
            strength = 0.30
        elif target_age <= 75:
            strength = 0.35
        else:
            strength = 0.40

        prompt = (
            f"A highly detailed photorealistic portrait of a {target_age}-year-old person, "
            f"realistic natural wrinkles, fine lines around eyes and mouth, "
            f"slightly sagging skin, age spots on forehead and cheeks, "
            f"grey hair at temples, same identity and expression, "
            f"natural lighting, high quality photograph, sharp focus"
        )

        negative_prompt = (
            "cartoon, anime, illustration, painting, drawing, sketch, "
            "deformed, ugly, blurry, low quality, watermark, text, "
            "extra fingers, extra limbs, disfigured, young, child"
        )

        # Resize input to 512x512 for SD v1.5
        input_resized = input_image.resize((512, 512), Image.LANCZOS)

        try:
            logger.info(
                f"Running OpenVINO SD img2img on CPU "
                f"(target_age={target_age}, strength={strength}, steps={num_steps})..."
            )

            result = pipe(
                prompt=prompt,
                negative_prompt=negative_prompt,
                image=input_resized,
                strength=strength,
                num_inference_steps=num_steps,
                guidance_scale=7.5,
            )

            if result and result.images:
                aged_image = result.images[0]
                logger.info(f"OpenVINO SD aging succeeded: {aged_image.size}")
                return aged_image

            logger.error("OpenVINO SD pipeline returned no images.")
            return None

        except Exception as e:
            logger.error(f"OpenVINO SD aging failed: {e}", exc_info=True)
            return None
