"""
Pattern tiling engine (Python/backend side).

Handles:
- CORE-004: Pattern tiling engine
- REPEAT-001: Straight-match tiling
- REPEAT-002: Half-drop tiling
- REPEAT-003: Free-match tiling
- REPEAT-005: Mural support

Generates a seamlessly tiled texture from a single wallpaper repeat tile,
at the correct real-world scale before perspective warping.
"""
import numpy as np
import cv2
from typing import Literal

RepeatType = Literal["straight", "half-drop", "free-match", "mural"]


def generate_tiled_texture(
    pattern_image: np.ndarray,
    repeat_type: RepeatType,
    repeat_width_inches: float,
    repeat_height_inches: float,
    wall_width_px: int,
    wall_height_px: int,
    pixels_per_inch: float,
) -> np.ndarray:
    """
    Generate a tiled texture covering the wall area.

    Args:
        pattern_image: Source pattern tile (H, W, 3 or 4), dtype uint8
        repeat_type: Tiling mode (straight, half-drop, free-match, mural)
        repeat_width_inches: Width of one pattern repeat in inches
        repeat_height_inches: Height of one pattern repeat in inches
        wall_width_px: Target wall width in pixels
        wall_height_px: Target wall height in pixels
        pixels_per_inch: Scale: pixels per inch on the wall plane

    Returns:
        Tiled texture numpy array (wall_height_px, wall_width_px, 3), dtype uint8
    """
    # TODO: Implement — CORE-004, REPEAT-001/002/003/005
    # 1. Calculate tile pixel size from repeat dimensions and pixels_per_inch
    # 2. Resize pattern_image to tile pixel size
    # 3. Dispatch to appropriate tiling function based on repeat_type
    # 4. Return filled texture

    raise NotImplementedError("generate_tiled_texture not yet implemented")


def tile_straight(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Straight-match repeat: simple grid tiling."""
    # TODO: Implement REPEAT-001
    raise NotImplementedError


def tile_half_drop(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Half-drop repeat: every other column offset by half the tile height."""
    # TODO: Implement REPEAT-002
    raise NotImplementedError


def tile_free_match(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Free-match/random repeat: no alignment required."""
    # TODO: Implement REPEAT-003
    raise NotImplementedError


def tile_mural(
    mural_image: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Mural: scale single image to cover the wall without tiling."""
    # TODO: Implement REPEAT-005
    raise NotImplementedError
