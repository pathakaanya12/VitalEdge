import logging
import numpy as np
import cv2
from PIL import Image
from typing import Optional

logger = logging.getLogger(__name__)

# Cache pipeline loading to avoid reloading on every request
_LOCAL_SD_PIPELINE = None


def _clip_safe(text: str, max_chars: int = 220) -> str:
    """Keep prompts short — CLIP truncates at 77 tokens and drops aging details."""
    text = " ".join(text.split())
    if len(text) <= max_chars:
        return text
    return text[: max_chars - 1].rsplit(" ", 1)[0] + "…"


class LocalSdFaceAger:
    """
    High-Performance Local Stable Diffusion Image-to-Image Face Aging Engine.
    Optimized for NVIDIA GeForce RTX 4060 Laptop GPU (8GB VRAM).
    """

    def __init__(self):
        self.available = False
        self.load_error = None

        try:
            import torch
            import diffusers
            from diffusers import StableDiffusionImg2ImgPipeline
        except ImportError as e:
            self.load_error = f"Missing PyTorch or diffusers library: {e}."
            return

        if not torch.cuda.is_available():
            self.load_error = "CUDA (NVIDIA GPU) is not available. Local SD engine requires a GPU."
            return

        self.available = True

    def _init_pipeline(self):
        global _LOCAL_SD_PIPELINE
        if _LOCAL_SD_PIPELINE is not None:
            return _LOCAL_SD_PIPELINE

        import torch
        from diffusers import StableDiffusionImg2ImgPipeline, DPMSolverMultistepScheduler

        try:
            import transformers.modeling_utils
            transformers.modeling_utils.check_torch_load_is_safe = lambda: None
        except Exception:
            pass
        try:
            import transformers.utils.import_utils
            transformers.utils.import_utils.check_torch_load_is_safe = lambda: None
        except Exception:
            pass

        model_id = "SG161222/Realistic_Vision_V6.0_B1_noVAE"
        logger.info(f"Loading Local SD Model '{model_id}' onto GPU...")

        torch.backends.cuda.matmul.allow_tf32 = True
        torch.backends.cudnn.allow_tf32 = True
        torch.backends.cudnn.benchmark = True

        pipe = StableDiffusionImg2ImgPipeline.from_pretrained(
            model_id,
            torch_dtype=torch.float16,
            safety_checker=None,
            requires_safety_checker=False,
        )
        pipe.scheduler = DPMSolverMultistepScheduler.from_config(
            pipe.scheduler.config,
            use_karras_sigmas=True,
            algorithm_type="dpmsolver++",
        )
        pipe = pipe.to("cuda")
        _LOCAL_SD_PIPELINE = pipe
        gpu_name = torch.cuda.get_device_name(0)
        vram_alloc = torch.cuda.memory_allocated(0) / (1024 ** 2)
        logger.info(f"Local SD loaded on {gpu_name} ({vram_alloc:.1f} MB VRAM).")
        return pipe

    def age_face(
        self,
        img_bgr: np.ndarray,
        target_age: int,
        years: int,
        facial_hair: str = "natural",
        gender: Optional[str] = None,
        session_id: Optional[str] = None,
    ) -> Optional[np.ndarray]:
        """Age a face crop with local SD img2img. Returns aged BGR image or None."""
        if not self.available:
            logger.warning(f"Local SD not available: {self.load_error}")
            return None

        if img_bgr is None or img_bgr.size == 0:
            logger.error("Input image is empty or None")
            return None

        try:
            import torch

            pipe = self._init_pipeline()

            is_male = True
            if gender is not None:
                is_male = gender.lower() in ["male", "m", "man"]
            else:
                try:
                    from backend.core.insight_models import get_faces

                    faces = get_faces(img_bgr)
                    if faces and hasattr(faces[0], "gender"):
                        is_male = faces[0].gender == 1
                except Exception:
                    pass

            gender_term = "man" if is_male else "woman"

            if facial_hair in ("clean_shaven", "clean-shaven", "none"):
                facial_hair = "clean"

            # Enough denoise for beard + white hair to appear (jaw no longer blended away)
            if years <= 5:
                denoise_strength = 0.26
            elif years <= 10:
                denoise_strength = 0.35
            elif years <= 20:
                denoise_strength = 0.45
            else:
                denoise_strength = 0.52

            # Visible white/grey hair + beard growth with age
            if years <= 5:
                age_bits = f"same {gender_term} age {target_age}, slight crow feet"
                hair_neg = ", bald"
            elif years <= 10:
                age_bits = f"same {gender_term} age {target_age}, gray white temples"
                hair_neg = ", jet black hair, bald"
            elif years <= 20:
                age_bits = f"same {gender_term} age {target_age}, many white hair strands, wrinkles"
                hair_neg = ", jet black hair, no gray hair, bald"
            else:
                age_bits = f"same {gender_term} age {target_age}, mostly white hair, aged skin"
                hair_neg = ", jet black hair, dark brown hair, no gray, bald"

            fh = ""
            fh_neg = ""
            if is_male:
                if facial_hair == "mustache":
                    fh = ", thin gray mustache" if years >= 20 else ", trimmed mustache"
                    fh_neg = ", goatee, handlebar mustache"
                elif facial_hair == "clean":
                    fh = ", clean shaven"
                    fh_neg = ", beard, mustache, goatee"
                else:
                    # natural — real jaw beard that grows/greys with age (not just lip shadow)
                    if years >= 30:
                        fh = ", full short gray white beard covering jaw and chin"
                        fh_neg = ", clean shaven, handlebar mustache, no beard"
                    elif years >= 20:
                        fh = ", full short salt-pepper beard on jaw and chin"
                        fh_neg = ", clean shaven, handlebar mustache, no beard"
                    elif years >= 10:
                        fh = ", short full beard on jaw"
                        fh_neg = ", clean shaven, handlebar mustache"
                    else:
                        fh = ", dense stubble beard on jaw"
                        fh_neg = ", clean shaven, handlebar mustache"

            if is_male:
                gender_neg = (
                    "woman, female, feminine, girl, makeup, lipstick, mascara, "
                    "beauty filter, soft jaw, different person"
                )
            else:
                gender_neg = "man, male, beard, different person"

            prompt = _clip_safe(
                f"{age_bits}{fh}, same person identical face, realistic photo"
            )
            negative_prompt = _clip_safe(
                f"{gender_neg}, young babyface, smooth skin, deformed, blurry, "
                f"soft focus, out of focus, painted, morph, extra fingers, bad anatomy"
                f"{fh_neg}{hair_neg}"
            )

            img_rgb = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2RGB)
            input_pil = Image.fromarray(img_rgb)
            original_size = input_pil.size
            orig_w, orig_h = original_size

            # Only shrink large crops — upscale-then-down was making every stage soft
            max_side = 768
            scale = min(1.0, max_side / max(orig_w, orig_h))
            sd_w = max(64, int(round(orig_w * scale / 8) * 8))
            sd_h = max(64, int(round(orig_h * scale / 8) * 8))
            sd_size = (sd_w, sd_h)
            if sd_size != original_size:
                input_pil = input_pil.resize(sd_size, Image.LANCZOS)

            seed = 42 + int(years) * 3
            # Slightly higher CFG so gray hair / beard prompts actually stick
            guidance = 6.5 if years <= 10 else 7.2
            steps = 32

            logger.info(
                f"GPU SD face-crop: age={target_age} (+{years}yr) denoise={denoise_strength} "
                f"seed={seed} size={sd_size} orig={original_size} prompt_len={len(prompt)}"
            )

            generator = torch.Generator(device="cuda").manual_seed(seed)
            with torch.inference_mode():
                output = pipe(
                    prompt=prompt,
                    negative_prompt=negative_prompt,
                    image=input_pil,
                    strength=denoise_strength,
                    guidance_scale=guidance,
                    num_inference_steps=steps,
                    generator=generator,
                ).images[0]

            if output.size != original_size:
                output = output.resize(original_size, Image.LANCZOS)
            return cv2.cvtColor(np.array(output), cv2.COLOR_RGB2BGR)

        except Exception as e:
            logger.error(f"Error in Local SD face aging: {e}", exc_info=True)
            return None
