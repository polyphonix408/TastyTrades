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
  - Runs SAM 2 locally on PyTorch MPS (Apple Silicon) or CPU
  - Uses sam2-hiera-small for speed

API mode (INFERENCE_MODE=api):
  - Calls HF Inference Endpoint for SAM 2
"""
from typing import NamedTuple
import numpy as np
from app.config import get_settings


class DetectedWall(NamedTuple):
    """A single detected wall with its mask and position info."""
    id: str
    label: str  # e.g., "Left Wall", "Center Wall", "Right Wall"
    mask: np.ndarray  # Binary mask, shape (H, W), dtype bool
    confidence: float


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
        List of DetectedWall objects, one per detected wall surface

    Raises:
        RuntimeError: if model inference fails
    """
    # TODO: Implement — CORE-001, CORE-002
    # 1. Load SAM 2 model (or create HF API client)
    # 2. Run automatic mask generation on the image
    # 3. Filter masks to keep only wall-like regions:
    #    - Large area (walls cover significant portions of the image)
    #    - High aspect ratio (taller than wide, or covering large vertical extent)
    #    - Not floor (no masks that primarily occupy the bottom third)
    #    - Not ceiling (no masks in top strip if very thin)
    # 4. Discriminate individual walls by position and orientation
    # 5. Label walls: "Left Wall", "Center Wall", "Right Wall"
    # 6. Return list of DetectedWall

    raise NotImplementedError("detect_walls not yet implemented")


def _load_sam2_local(model_size: str, hf_token: str):
    """Load SAM 2 model for local PyTorch inference."""
    # TODO: Load facebook/sam2-hiera-small or facebook/sam2-hiera-large
    # Use MPS device on Apple Silicon, fallback to CPU
    raise NotImplementedError


def _filter_wall_masks(masks: list, image_shape: tuple) -> list:
    """
    Filter SAM 2 output masks to keep only wall-like surfaces.
    Heuristics: area, aspect ratio, vertical extent, position.
    """
    # TODO: Implement wall classification heuristics
    raise NotImplementedError


def _label_walls(walls: list, image_width: int) -> list[DetectedWall]:
    """
    Assign spatial labels to detected walls based on their horizontal position.
    """
    # TODO: Sort walls by centroid X position, assign Left/Center/Right labels
    raise NotImplementedError
