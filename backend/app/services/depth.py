"""
Depth estimation service.

Handles CORE-008: Depth-aware layering using DepthAnything V2.

Produces a monocular depth map from a room photo.
The depth map is used to refine occlusion ordering:
objects closer to the camera than the wall plane correctly
occlude the composited wallpaper.

Dev mode: runs Depth-Anything-V2-Small-hf locally on CUDA/MPS/CPU
API mode: calls HF Inference Endpoint
"""
from __future__ import annotations

import io
import numpy as np
import cv2

from app.config import get_settings


# Module-level model cache
_depth_model_cache: dict = {}


def estimate_depth(
    image: np.ndarray,
    inference_mode: str = "local",
    model_size: str = "small",
    hf_token: str = "",
) -> np.ndarray:
    """
    Run DepthAnything V2 on a room photo to produce a depth map.

    Args:
        image: numpy array (H, W, 3) RGB uint8
        inference_mode: "local" or "api"
        model_size: "small" or "large"
        hf_token: Hugging Face token

    Returns:
        Depth map (H, W) float32, normalized to [0, 1].
        Higher values = farther from camera (walls approx 0.6-0.9).
        Lower values = closer to camera (furniture approx 0.1-0.5).
    """
    if inference_mode == "api":
        return _estimate_depth_api(image, model_size, hf_token)
    else:
        return _estimate_depth_local(image, model_size, hf_token)


# --- local inference ----------------------------------------------------------

def _estimate_depth_local(
    image: np.ndarray,
    model_size: str,
    hf_token: str,
) -> np.ndarray:
    """Run DepthAnything V2 locally via the transformers library."""
    H, W = image.shape[:2]
    processor, model, device = _load_depth_model_local(model_size, hf_token)

    import torch
    from PIL import Image as PILImage

    pil_image = PILImage.fromarray(image)
    inputs = processor(images=pil_image, return_tensors="pt").to(device)

    with torch.no_grad():
        outputs = model(**inputs)

    # predicted_depth: (1, H', W') tensor
    depth_tensor = outputs.predicted_depth.squeeze()
    depth_np = depth_tensor.cpu().float().numpy()

    # Resize back to original image size
    depth_resized = cv2.resize(depth_np, (W, H), interpolation=cv2.INTER_LINEAR)

    # Normalize to [0, 1]
    d_min, d_max = float(depth_resized.min()), float(depth_resized.max())
    if d_max - d_min < 1e-6:
        return np.ones((H, W), dtype=np.float32) * 0.5

    depth_norm = (depth_resized - d_min) / (d_max - d_min)

    # DepthAnything V2 outputs higher values for closer objects (disparity-like).
    # Invert so higher = farther (wall convention used by compositor).
    return (1.0 - depth_norm).astype(np.float32)


def _load_depth_model_local(model_size: str, hf_token: str):
    """Load (or retrieve cached) DepthAnything V2 model and processor."""
    cache_key = f"depth_{model_size}"
    if cache_key in _depth_model_cache:
        return _depth_model_cache[cache_key]

    device = _get_device()

    try:
        from transformers import AutoImageProcessor, AutoModelForDepthEstimation
    except ImportError:
        raise RuntimeError(
            "transformers library not installed. Run: pip install transformers"
        )

    model_id = (
        "depth-anything/Depth-Anything-V2-Large-hf" if model_size == "large"
        else "depth-anything/Depth-Anything-V2-Small-hf"
    )

    token = hf_token or None
    processor = AutoImageProcessor.from_pretrained(model_id, token=token)
    model = AutoModelForDepthEstimation.from_pretrained(model_id, token=token)
    model = model.to(device).eval()

    _depth_model_cache[cache_key] = (processor, model, device)
    return processor, model, device


# --- API inference ------------------------------------------------------------

def _estimate_depth_api(
    image: np.ndarray,
    model_size: str,
    hf_token: str,
) -> np.ndarray:
    """Call HF Inference Endpoint for depth estimation."""
    settings = get_settings()
    endpoint_url = settings.hf_inference_endpoint_depth

    if not endpoint_url:
        return _estimate_depth_local(image, model_size, hf_token)

    import requests
    from PIL import Image as PILImage

    H, W = image.shape[:2]
    pil_img = PILImage.fromarray(image)
    buf = io.BytesIO()
    pil_img.save(buf, format="JPEG", quality=90)
    img_bytes = buf.getvalue()

    headers = {"Authorization": f"Bearer {hf_token}"}
    response = requests.post(
        endpoint_url,
        headers=headers,
        files={"file": ("image.jpg", img_bytes, "image/jpeg")},
        timeout=30,
    )

    if response.status_code != 200:
        raise RuntimeError(
            f"Depth API returned {response.status_code}: {response.text}"
        )

    depth_bytes = response.content
    depth_arr = np.frombuffer(depth_bytes, dtype=np.uint8)
    depth_img = cv2.imdecode(depth_arr, cv2.IMREAD_GRAYSCALE)

    if depth_img is None:
        raise RuntimeError("Could not decode depth map from API response")

    depth_resized = cv2.resize(depth_img, (W, H), interpolation=cv2.INTER_LINEAR)
    depth_norm = depth_resized.astype(np.float32) / 255.0

    return (1.0 - depth_norm)


# --- device selection ---------------------------------------------------------

def _get_device():
    """Select best available compute device: MPS > CUDA > CPU."""
    import torch
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")
