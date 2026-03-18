"""
Depth estimation service.

Handles CORE-008: Depth-aware layering using DepthAnything V2.

Produces a monocular depth map from a room photo.
The depth map is used to refine occlusion ordering:
objects closer to the camera than the wall plane correctly
occlude the composited wallpaper.

Dev mode: runs Depth-Anything-V2-Small-hf locally on MPS/CPU
API mode: calls HF Inference Endpoint
"""
import numpy as np
from app.config import get_settings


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
        Higher values = farther from camera (walls are typically 0.6–0.9).
        Lower values = closer to camera (furniture is typically 0.2–0.6).
    """
    # TODO: Implement — CORE-008, PIPE-003
    # Local mode:
    #   1. Load depth-anything/Depth-Anything-V2-Small-hf (or Large)
    #   2. Preprocess image for model input
    #   3. Run inference on MPS/CPU
    #   4. Postprocess depth map to normalized float32
    # API mode:
    #   1. POST image to HF_INFERENCE_ENDPOINT_DEPTH
    #   2. Parse response
    # Return depth map

    raise NotImplementedError("estimate_depth not yet implemented")


def _load_depth_model_local(model_size: str, hf_token: str):
    """Load DepthAnything V2 for local inference."""
    # TODO: Use transformers AutoModelForDepthEstimation + AutoImageProcessor
    raise NotImplementedError
