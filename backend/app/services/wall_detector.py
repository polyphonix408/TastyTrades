"""
Wall detector service.

Handles:
- CORE-001: Wall surface detection using SAM 2
- CORE-002: Multi-wall discrimination (left/center/right wall labels)

Uses SAM 2 (Segment Anything Model 2) to automatically segment wall
surfaces in a room photo, then applies heuristics to:
1. Distinguish wall surfaces from floors, ceilings, and furniture
2. Label individual walls (left wall, center wall, right wall)
3. Order walls by spatial position

Dev mode (INFERENCE_MODE=local):
  - Runs SAM 2 locally on MPS (Apple Silicon), CUDA (GPU), or CPU
  - Uses sam2-hiera-small for speed

API mode (INFERENCE_MODE=api):
  - Calls HF Inference Endpoint for SAM 2
"""
from __future__ import annotations

import io
import base64
from typing import NamedTuple

import numpy as np
import cv2

from app.config import get_settings


class DetectedWall(NamedTuple):
    """A single detected wall with its mask and position info."""
    id: str
    label: str       # e.g., "Left Wall", "Center Wall", "Right Wall"
    mask: np.ndarray  # Binary mask, shape (H, W), dtype bool
    confidence: float


# Module-level model cache (avoid reloading on every request)
_model_cache: dict = {}


def detect_walls(
    image: np.ndarray,
    inference_mode: str = "local",
    model_size: str = "small",
    hf_token: str = "",
) -> list[DetectedWall]:
    """
    Run SAM 2 wall segmentation on a room photo.

    Args:
        image: numpy array (H, W, 3) in RGB, dtype uint8
        inference_mode: "local" (PyTorch) or "api" (HF Inference Endpoint)
        model_size: "small" or "large"
        hf_token: Hugging Face token for model access

    Returns:
        List of DetectedWall objects, one per detected wall surface.
        Returns empty list if no walls detected (not an error).

    Raises:
        RuntimeError: if model inference fails
    """
    if inference_mode == "api":
        raw_masks = _run_sam2_api(image, model_size, hf_token)
    else:
        raw_masks = _run_sam2_local(image, model_size, hf_token)

    H, W = image.shape[:2]
    wall_masks = _filter_wall_masks(raw_masks, (H, W))
    return _label_walls(wall_masks, W)


# ─── SAM 2 local inference ────────────────────────────────────────────────────

def _run_sam2_local(image: np.ndarray, model_size: str, hf_token: str) -> list[dict]:
    """
    Run SAM 2 automatic mask generation locally using PyTorch.
    Returns raw SAM 2 mask dicts: {segmentation, area, bbox, predicted_iou, stability_score}
    """
    generator = _load_sam2_local(model_size, hf_token)

    try:
        masks = generator.generate(image)
    except Exception as e:
        raise RuntimeError(f"SAM 2 inference failed: {e}") from e

    return masks


def _load_sam2_local(model_size: str, hf_token: str):
    """Load (or retrieve cached) SAM 2 automatic mask generator for local inference."""
    cache_key = f"sam2_{model_size}"
    if cache_key in _model_cache:
        return _model_cache[cache_key]

    device = _get_device()

    try:
        from sam2.build_sam import build_sam2_hf
        from sam2.automatic_mask_generator import SAM2AutomaticMaskGenerator
    except ImportError:
        raise RuntimeError(
            "sam2 package not installed. Run: "
            "pip install git+https://github.com/facebookresearch/segment-anything-2.git"
        )

    model_id = (
        "facebook/sam2-hiera-large" if model_size == "large"
        else "facebook/sam2-hiera-small"
    )

    import torch
    torch.set_grad_enabled(False)

    model = build_sam2_hf(model_id, device=str(device), token=hf_token or None)

    generator = SAM2AutomaticMaskGenerator(
        model=model,
        points_per_side=16,          # Grid density (16×16 = 256 prompts)
        pred_iou_thresh=0.70,        # IoU quality threshold
        stability_score_thresh=0.85, # Mask stability threshold
        min_mask_region_area=2000,   # Ignore tiny masks (< ~45×45 px)
        output_mode="binary_mask",
    )

    _model_cache[cache_key] = generator
    return generator


# ─── SAM 2 API inference ──────────────────────────────────────────────────────

def _run_sam2_api(image: np.ndarray, model_size: str, hf_token: str) -> list[dict]:
    """
    Call HF Inference Endpoint for SAM 2 automatic segmentation.
    Falls back to local if endpoint URL is not configured.
    """
    settings = get_settings()
    endpoint_url = settings.hf_inference_endpoint_sam2

    if not endpoint_url:
        # No endpoint configured — fall back to local
        return _run_sam2_local(image, model_size, hf_token)

    import requests
    from PIL import Image

    # Encode image to JPEG bytes
    pil_img = Image.fromarray(image)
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
        raise RuntimeError(f"HF API returned {response.status_code}: {response.text}")

    data = response.json()
    # Convert HF response format to SAM 2 mask dict format
    return _parse_hf_response(data, image.shape[:2])


def _parse_hf_response(data: list | dict, image_shape: tuple) -> list[dict]:
    """Parse HF Inference API response into SAM 2-compatible mask dicts."""
    H, W = image_shape
    masks = []
    items = data if isinstance(data, list) else data.get("masks", [])
    for item in items:
        # HF returns RLE or base64-encoded mask
        if "mask" in item:
            mask_bytes = base64.b64decode(item["mask"])
            mask_arr = np.frombuffer(mask_bytes, dtype=np.uint8).reshape(H, W) > 0
        else:
            continue
        masks.append({
            "segmentation": mask_arr,
            "area": int(mask_arr.sum()),
            "predicted_iou": item.get("score", 0.8),
            "stability_score": item.get("stability", 0.85),
        })
    return masks


# ─── wall filtering heuristics ────────────────────────────────────────────────

def _filter_wall_masks(masks: list[dict], image_shape: tuple) -> list[dict]:
    """
    Filter SAM 2 output masks to keep only wall-like surfaces.

    Heuristics (all must pass):
    - Area ≥ 5% of image area (walls are large)
    - Vertical extent ≥ 30% of image height
    - Mask centroid is in the middle 80% of image height (not floor/ceiling)
    - Aspect ratio: bounding box height ≥ bounding box width × 0.5
    - Not primarily in bottom 15% of image (floor)
    - Not primarily in top 10% of image (ceiling)
    """
    H, W = image_shape
    image_area = H * W
    min_area = image_area * 0.05

    wall_masks = []
    for m in masks:
        seg: np.ndarray = m["segmentation"]
        area = int(seg.sum())

        if area < min_area:
            continue

        # Bounding box of the mask
        rows = np.any(seg, axis=1)
        cols = np.any(seg, axis=0)
        if not rows.any():
            continue
        rmin, rmax = int(np.argmax(rows)), int(len(rows) - 1 - np.argmax(rows[::-1]))
        cmin, cmax = int(np.argmax(cols)), int(len(cols) - 1 - np.argmax(cols[::-1]))

        bbox_h = rmax - rmin
        bbox_w = cmax - cmin

        # Vertical extent check
        if bbox_h < H * 0.30:
            continue

        # Aspect ratio: not too horizontal (floor/ceiling are very wide and short)
        if bbox_h < bbox_w * 0.4:
            continue

        # Centroid position
        cy = float(np.argwhere(seg).mean(axis=0)[0])

        # Skip if centroid is in the very top or bottom strip
        if cy < H * 0.05 or cy > H * 0.90:
            continue

        # Skip if mask is mostly in the bottom 15% (floor candidate)
        bottom_strip = seg[int(H * 0.85):, :]
        if bottom_strip.sum() > area * 0.6:
            continue

        # Skip if mask is mostly in the top 10% (ceiling candidate)
        top_strip = seg[:int(H * 0.10), :]
        if top_strip.sum() > area * 0.5:
            continue

        wall_masks.append(m)

    return wall_masks


def _label_walls(walls: list[dict], image_width: int) -> list[DetectedWall]:
    """
    Assign spatial labels to detected walls based on their horizontal centroid position.
    Sorts walls left-to-right and assigns Left/Center/Right labels.
    """
    if not walls:
        return []

    # Compute centroid X for each wall
    def centroid_x(m: dict) -> float:
        seg = m["segmentation"]
        cols = np.argwhere(seg)[:, 1]
        return float(cols.mean()) if len(cols) else 0.0

    walls_sorted = sorted(walls, key=centroid_x)
    n = len(walls_sorted)

    # Label assignment based on count
    if n == 1:
        position_labels = ["Center Wall"]
    elif n == 2:
        position_labels = ["Left Wall", "Right Wall"]
    elif n == 3:
        position_labels = ["Left Wall", "Center Wall", "Right Wall"]
    else:
        # 4+ walls: label first three, rest as "Wall N"
        position_labels = ["Left Wall", "Center Wall", "Right Wall"]
        for i in range(3, n):
            position_labels.append(f"Wall {i + 1}")

    result = []
    for i, (wall_dict, label) in enumerate(zip(walls_sorted, position_labels)):
        seg = wall_dict["segmentation"].astype(bool)
        confidence = float(
            (wall_dict.get("predicted_iou", 0.8) + wall_dict.get("stability_score", 0.85)) / 2
        )
        result.append(DetectedWall(
            id=f"wall_{i}",
            label=label,
            mask=seg,
            confidence=confidence,
        ))

    return result


# ─── device selection ─────────────────────────────────────────────────────────

def _get_device():
    """Select best available compute device: MPS > CUDA > CPU."""
    import torch
    if torch.backends.mps.is_available():
        return torch.device("mps")
    if torch.cuda.is_available():
        return torch.device("cuda")
    return torch.device("cpu")
