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
    pattern_rgb = _to_rgb(pattern_image)

    if repeat_type == "mural":
        return tile_mural(pattern_rgb, wall_width_px, wall_height_px)

    # Tile width from real-world repeat width. Height is derived from the source
    # image's natural aspect ratio — the image is the authoritative source for
    # tile proportions. repeat_height_inches defaults to 21 (square) and would
    # distort non-square patterns if used directly.
    tile_w = max(4, int(round(repeat_width_inches * pixels_per_inch)))
    src_h, src_w = pattern_rgb.shape[:2]
    tile_h = max(4, int(round(tile_w * src_h / src_w)))

    # Resize pattern to target tile size
    tile = cv2.resize(pattern_rgb, (tile_w, tile_h), interpolation=cv2.INTER_LANCZOS4)

    if repeat_type == "straight":
        return tile_straight(tile, wall_width_px, wall_height_px)
    elif repeat_type == "half-drop":
        return tile_half_drop(tile, wall_width_px, wall_height_px)
    elif repeat_type == "free-match":
        return tile_free_match(tile, wall_width_px, wall_height_px)
    else:
        return tile_straight(tile, wall_width_px, wall_height_px)


def tile_straight(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Straight-match repeat: simple grid tiling using numpy.tile."""
    th, tw = tile.shape[:2]
    cols = -(-canvas_width // tw)   # ceil division
    rows = -(-canvas_height // th)
    tiled = np.tile(tile, (rows, cols, 1))
    return tiled[:canvas_height, :canvas_width].copy()


def tile_half_drop(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """
    Half-drop repeat: every other column is offset downward by half the tile height.
    This creates the classic diagonal alignment pattern.
    """
    th, tw = tile.shape[:2]
    canvas = np.zeros((canvas_height, canvas_width, 3), dtype=np.uint8)

    col = 0
    col_idx = 0
    while col < canvas_width:
        offset = (th // 2) if col_idx % 2 == 1 else 0
        x1 = col
        x2 = min(col + tw, canvas_width)
        src_x2 = x2 - x1

        row = -offset
        while row < canvas_height:
            y1 = max(row, 0)
            y2 = min(row + th, canvas_height)
            if y1 >= y2:
                row += th
                continue
            src_y1 = y1 - row
            src_y2 = src_y1 + (y2 - y1)
            canvas[y1:y2, x1:x2] = tile[src_y1:src_y2, :src_x2]
            row += th

        col += tw
        col_idx += 1

    return canvas


def tile_free_match(
    tile: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """
    Free-match / random repeat: no alignment constraints.
    Uses straight tiling since there is no required inter-strip alignment.
    """
    return tile_straight(tile, canvas_width, canvas_height)


def tile_mural(
    mural_image: np.ndarray,
    canvas_width: int,
    canvas_height: int,
) -> np.ndarray:
    """Mural: scale a single image to fill the entire wall without tiling."""
    return cv2.resize(mural_image, (canvas_width, canvas_height), interpolation=cv2.INTER_LANCZOS4)


# ─── helpers ────────────────────────────────────────────────────────────────

def _to_rgb(image: np.ndarray) -> np.ndarray:
    """Convert any image array to RGB uint8."""
    if image.ndim == 2:
        return cv2.cvtColor(image, cv2.COLOR_GRAY2RGB)
    if image.shape[2] == 4:
        return cv2.cvtColor(image, cv2.COLOR_RGBA2RGB)
    return image
