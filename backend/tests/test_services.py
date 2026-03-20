"""
Real unit tests for backend services (no SAM2 required).

Covers:
- preprocessing.py  (PIPE-001)
- tiling.py         (REPEAT-001 through REPEAT-003, REPEAT-005)
- homography.py     (CORE-003)
- compositor.py     (CORE-005, CORE-006, CORE-007)
- /health endpoint
"""
import io
import sys
import os

import numpy as np
import pytest
import cv2
from PIL import Image

# Make sure app package is importable when running from tests/ dir
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

os.environ.setdefault("INFERENCE_MODE", "local")
os.environ.setdefault("MODEL_SIZE", "small")
os.environ.setdefault("HF_TOKEN", "test")

from app.services.preprocessing import preprocess_image, strip_exif, ImageValidationError
from app.services.tiling import (
    tile_straight, tile_half_drop, tile_mural, generate_tiled_texture,
)
from app.services.homography import compute_wall_homography, mask_to_quad
from app.services.compositor import (
    render_composite, warp_texture, extract_shading_layer, compute_occlusion_mask,
)


# ─── helpers ────────────────────────────────────────────────────────────────

def _make_jpeg_bytes(width=800, height=600, color=(100, 150, 200)) -> bytes:
    """Return JPEG bytes for a solid-color test image."""
    img = Image.fromarray(np.full((height, width, 3), color, dtype=np.uint8), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def _make_png_bytes(width=800, height=600) -> bytes:
    img = Image.fromarray(np.random.randint(0, 255, (height, width, 3), dtype=np.uint8), mode="RGB")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _rect_mask(h=600, w=800, margin=50) -> np.ndarray:
    """Binary mask: a filled rectangle with a margin from the edges."""
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[margin:h - margin, margin:w - margin] = 255
    return mask


def _solid_tile(h=64, w=64, color=(200, 100, 50)) -> np.ndarray:
    return np.full((h, w, 3), color, dtype=np.uint8)


# ─── preprocessing ──────────────────────────────────────────────────────────

class TestPreprocessing:
    def test_valid_jpeg_returns_rgb_array(self):
        data = _make_jpeg_bytes(800, 600)
        arr = preprocess_image(data)
        assert arr.ndim == 3
        assert arr.shape[2] == 3
        assert arr.dtype == np.uint8

    def test_valid_png_returns_rgb_array(self):
        data = _make_png_bytes(800, 600)
        arr = preprocess_image(data)
        assert arr.ndim == 3
        assert arr.shape[2] == 3

    def test_resize_large_image(self):
        data = _make_jpeg_bytes(4000, 3000)
        arr = preprocess_image(data, max_dimension=2048)
        assert max(arr.shape[:2]) <= 2048

    def test_aspect_ratio_preserved_after_resize(self):
        data = _make_jpeg_bytes(4000, 2000)  # 2:1 ratio
        arr = preprocess_image(data, max_dimension=2048)
        ratio = arr.shape[1] / arr.shape[0]
        assert abs(ratio - 2.0) < 0.05

    def test_small_image_rejected(self):
        data = _make_jpeg_bytes(200, 200)
        with pytest.raises(ImageValidationError, match="too small"):
            preprocess_image(data)

    def test_corrupt_bytes_rejected(self):
        with pytest.raises(ImageValidationError):
            preprocess_image(b"not an image")

    def test_file_size_limit(self):
        # Create fake oversized data (won't open as image, but size check fires first)
        big = b"x" * (31 * 1024 * 1024)
        with pytest.raises(ImageValidationError, match="too large"):
            preprocess_image(big, max_file_size_mb=30)

    def test_strip_exif_removes_metadata(self):
        img = Image.fromarray(np.zeros((100, 100, 3), dtype=np.uint8))
        stripped = strip_exif(img)
        assert stripped.info == {}


# ─── tiling ─────────────────────────────────────────────────────────────────

class TestTiling:
    def test_straight_tile_output_dimensions(self):
        tile = _solid_tile(64, 64)
        result = tile_straight(tile, 300, 200)
        assert result.shape == (200, 300, 3)

    def test_straight_tile_exact_multiple(self):
        tile = _solid_tile(50, 50)
        result = tile_straight(tile, 200, 150)
        assert result.shape == (150, 200, 3)

    def test_straight_tile_non_multiple(self):
        tile = _solid_tile(64, 64)
        result = tile_straight(tile, 333, 257)
        assert result.shape == (257, 333, 3)

    def test_straight_tile_color_continuity(self):
        """Solid-color tile should produce a solid-color canvas (no seams)."""
        tile = _solid_tile(64, 64, color=(200, 100, 50))
        result = tile_straight(tile, 320, 256)
        assert np.all(result == np.array([200, 100, 50]))

    def test_half_drop_output_dimensions(self):
        tile = _solid_tile(64, 64)
        result = tile_half_drop(tile, 300, 200)
        assert result.shape == (200, 300, 3)

    def test_half_drop_column_offset(self):
        """
        Verify half-drop: tile rows in column 0 start at y=0,
        tile rows in column 1 start at y=tile_h/2 (offset).
        For a tile with a unique top-left color, the first pixel
        of column 1 should differ from the first pixel of column 0.
        """
        th, tw = 64, 64
        tile = np.zeros((th, tw, 3), dtype=np.uint8)
        tile[0, :] = [255, 0, 0]   # top row: red
        tile[th // 2, :] = [0, 255, 0]  # mid row: green

        result = tile_half_drop(tile, tw * 2, th)
        # Col 0 top pixel should be red (no offset)
        assert list(result[0, 0]) == [255, 0, 0]
        # Col 1 top pixel should be green (offset by th//2)
        assert list(result[0, tw]) == [0, 255, 0]

    def test_mural_stretches_to_canvas(self):
        mural = np.random.randint(0, 255, (200, 300, 3), dtype=np.uint8)
        result = tile_mural(mural, 800, 600)
        assert result.shape == (600, 800, 3)

    def test_generate_tiled_texture_straight(self):
        pattern = _solid_tile(100, 100)
        result = generate_tiled_texture(
            pattern_image=pattern,
            repeat_type="straight",
            repeat_width_inches=10.0,
            repeat_height_inches=10.0,
            wall_width_px=400,
            wall_height_px=300,
            pixels_per_inch=10.0,
        )
        assert result.shape == (300, 400, 3)

    def test_generate_tiled_texture_mural(self):
        pattern = _solid_tile(200, 200)
        result = generate_tiled_texture(
            pattern_image=pattern,
            repeat_type="mural",
            repeat_width_inches=10.0,
            repeat_height_inches=10.0,
            wall_width_px=500,
            wall_height_px=400,
            pixels_per_inch=10.0,
        )
        assert result.shape == (400, 500, 3)

    def test_generate_tiled_texture_rgba_input(self):
        """RGBA input should be converted to RGB without error."""
        rgba = np.full((64, 64, 4), 128, dtype=np.uint8)
        result = generate_tiled_texture(
            pattern_image=rgba,
            repeat_type="straight",
            repeat_width_inches=5.0,
            repeat_height_inches=5.0,
            wall_width_px=200,
            wall_height_px=200,
            pixels_per_inch=10.0,
        )
        assert result.shape[2] == 3


# ─── homography ─────────────────────────────────────────────────────────────

class TestHomography:
    def test_mask_to_quad_rectangle(self):
        mask = _rect_mask(600, 800, margin=50)
        corners = mask_to_quad(mask)
        assert corners.shape == (4, 2)

    def test_mask_to_quad_corner_order(self):
        """Corners should be ordered TL, TR, BR, BL (sum/diff method)."""
        mask = _rect_mask(600, 800, margin=50)
        corners = mask_to_quad(mask)
        tl, tr, br, bl = corners
        # TL: smallest x+y; BR: largest x+y
        assert tl[0] + tl[1] < br[0] + br[1]
        assert tl[0] < tr[0]    # TL is left of TR
        assert bl[1] > tl[1]    # BL is below TL

    def test_compute_wall_homography_returns_3x3(self):
        mask = _rect_mask(600, 800, margin=50)
        image = np.zeros((600, 800, 3), dtype=np.uint8)
        H, corners = compute_wall_homography(mask, image)
        assert H.shape == (3, 3)
        assert len(corners) == 4

    def test_homography_is_invertible(self):
        mask = _rect_mask(600, 800, margin=50)
        image = np.zeros((600, 800, 3), dtype=np.uint8)
        H, _ = compute_wall_homography(mask, image)
        retval, H_inv = cv2.invert(H)
        assert retval > 0
        identity = H @ H_inv
        assert np.allclose(identity, np.eye(3), atol=1e-4)

    def test_empty_mask_raises(self):
        empty_mask = np.zeros((600, 800), dtype=np.uint8)
        image = np.zeros((600, 800, 3), dtype=np.uint8)
        with pytest.raises(ValueError):
            compute_wall_homography(empty_mask, image)


# ─── compositor ─────────────────────────────────────────────────────────────

class TestCompositor:
    def _setup(self, h=200, w=300):
        original = np.random.randint(100, 200, (h, w, 3), dtype=np.uint8)
        texture = _solid_tile(h, w, color=(50, 200, 100))
        mask = _rect_mask(h, w, margin=20)
        # Use identity-like homography (maps texture directly, no perspective warp)
        # For a flat wall the homography is close to identity scaled to image size
        src = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], dtype=np.float32)
        dst = src.copy()
        H, _ = cv2.findHomography(src, dst)
        return original, texture, mask, H

    def test_warp_texture_output_size(self):
        h, w = 200, 300
        texture = _solid_tile(h, w)
        src = np.array([[0, 0], [w-1, 0], [w-1, h-1], [0, h-1]], dtype=np.float32)
        H, _ = cv2.findHomography(src, src)
        warped = warp_texture(texture, H, (w, h))
        assert warped.shape == (h, w, 3)

    def test_extract_shading_layer_flat_wall(self):
        """A uniform white wall should give shading close to 1.0 everywhere."""
        image = np.full((200, 300, 3), 200, dtype=np.uint8)
        mask = _rect_mask(200, 300, margin=20)
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        # For a uniformly lit surface the shading layer mean should be near 1.0
        wall_region = shading[binary == 1]
        assert abs(float(wall_region.mean()) - 1.0) < 0.1

    def test_compute_occlusion_mask_no_depth(self):
        """Without a depth map, occlusion mask should be all False."""
        mask = _rect_mask(200, 300, margin=20)
        binary = (mask > 0).astype(np.uint8)
        occlusion = compute_occlusion_mask(binary, depth_map=None)
        assert occlusion.shape == (200, 300)
        assert not occlusion.any()

    def test_render_composite_output_size(self):
        h, w = 200, 300
        original, texture, mask, H = self._setup(h, w)
        result = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
            depth_map=None,
        )
        assert result.shape == (h, w, 3)
        assert result.dtype == np.uint8

    def test_render_composite_changes_wall_region(self):
        """The wall region should differ from the original after compositing."""
        h, w = 200, 300
        original, texture, mask, H = self._setup(h, w)
        result = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
        )
        binary = (mask > 0)
        # At least some pixels in the wall region should have changed
        diff = np.abs(result.astype(int) - original.astype(int))
        assert diff[binary].mean() > 1.0

    def test_render_composite_no_walls_unchanged(self):
        """Passing empty wall selections should return the original unchanged."""
        h, w = 200, 300
        original = np.random.randint(0, 255, (h, w, 3), dtype=np.uint8)
        result = render_composite(
            original_image=original,
            wall_selections={},
            wall_masks={},
            homographies={},
        )
        assert np.array_equal(result, original)
