"""
Tests for the pattern tiling engine (TEST-001).

These complement test_services.py::TestTiling.
We focus on seam-continuity, half-drop offset verification, and mural scaling.
"""
import numpy as np
import pytest
import sys, os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("INFERENCE_MODE", "local")
os.environ.setdefault("MODEL_SIZE", "small")
os.environ.setdefault("HF_TOKEN", "test")

from app.services.tiling import tile_straight, tile_half_drop, tile_mural, generate_tiled_texture


# ─── helpers ──────────────────────────────────────────────────────────────────

def _gradient_tile(h: int, w: int) -> np.ndarray:
    """Tile with a horizontal gradient (column index = pixel value) for seam testing."""
    tile = np.zeros((h, w, 3), dtype=np.uint8)
    for x in range(w):
        tile[:, x] = [x, x, x]
    return tile


def _striped_tile(h: int, w: int, stripe_width: int = 8) -> np.ndarray:
    """Tile with alternating black/white vertical stripes."""
    tile = np.zeros((h, w, 3), dtype=np.uint8)
    for x in range(w):
        if (x // stripe_width) % 2 == 0:
            tile[:, x] = [255, 255, 255]
    return tile


# ─── tile_straight ───────────────────────────────────────────────────────────

class TestTileStraight:
    def test_no_seams_at_horizontal_boundaries(self):
        """
        Pixel at column W-1 of tile should equal pixel at column 0 of the next tile
        (i.e. no wrap-around discontinuity for a gradient tile).

        tile_straight repeats tiles; at tile boundaries the right edge of one
        tile meets the left edge of the next. For a gradient that restarts at 0,
        that boundary will be a jump — but within each tile repetition there
        should be no unexpected discontinuity.
        """
        th, tw = 32, 32
        tile = _gradient_tile(th, tw)
        canvas_w, canvas_h = 128, 64  # exactly 4 × 2 tiles
        result = tile_straight(tile, canvas_w, canvas_h)

        # The gradient should restart every tw pixels
        for col in range(0, canvas_w, tw):
            # Value at start of each tile should be 0 (matches tile[:,0])
            assert result[0, col, 0] == 0, f"Expected 0 at tile boundary col={col}"

    def test_solid_tile_no_discontinuities(self):
        """Solid-color tile should produce a perfectly uniform canvas."""
        tile = np.full((64, 64, 3), 170, dtype=np.uint8)
        result = tile_straight(tile, 320, 256)
        assert np.all(result == 170)

    def test_output_exactly_requested_size(self):
        """Output canvas must match requested (width, height)."""
        tile = np.ones((50, 50, 3), dtype=np.uint8) * 100
        result = tile_straight(tile, 333, 257)
        assert result.shape == (257, 333, 3)

    def test_single_pixel_tile(self):
        """A 1×1 tile should fill the entire canvas with that color."""
        tile = np.full((1, 1, 3), 42, dtype=np.uint8)
        result = tile_straight(tile, 100, 80)
        assert result.shape == (80, 100, 3)
        assert np.all(result == 42)


# ─── tile_half_drop ───────────────────────────────────────────────────────────

class TestTileHalfDrop:
    def test_output_dimensions(self):
        tile = np.ones((64, 64, 3), dtype=np.uint8) * 200
        result = tile_half_drop(tile, 300, 200)
        assert result.shape == (200, 300, 3)

    def test_half_drop_offset_distinct_rows(self):
        """
        In half-drop, column 0 starts at y=0 and column 1 starts at y=tile_h/2.
        Use a tile with a bright top row and a bright mid row to verify this.
        """
        th, tw = 64, 64
        tile = np.zeros((th, tw, 3), dtype=np.uint8)
        tile[0, :] = [255, 0, 0]        # top row: red
        tile[th // 2, :] = [0, 255, 0]  # mid row: green

        result = tile_half_drop(tile, tw * 2, th)
        # Column 0, row 0 → top of tile → red
        assert list(result[0, 0]) == [255, 0, 0], "Column 0 top should be red"
        # Column 1 (=tw), row 0 → starts at mid of tile → green
        assert list(result[0, tw]) == [0, 255, 0], "Column 1 top should be green (half-drop)"

    def test_solid_tile_uniform_canvas(self):
        """A solid-color tile in half-drop mode should still produce a uniform canvas."""
        tile = np.full((64, 64, 3), 99, dtype=np.uint8)
        result = tile_half_drop(tile, 256, 128)
        assert np.all(result == 99)

    def test_non_multiple_dimensions(self):
        """Canvas size not a multiple of tile size should still produce correct shape."""
        tile = np.ones((50, 50, 3), dtype=np.uint8) * 128
        result = tile_half_drop(tile, 333, 257)
        assert result.shape == (257, 333, 3)


# ─── tile_mural ───────────────────────────────────────────────────────────────

class TestTileMural:
    def test_mural_covers_entire_canvas(self):
        """Mural mode should scale the source image to exactly fill the canvas."""
        mural = np.random.randint(0, 255, (200, 300, 3), dtype=np.uint8)
        result = tile_mural(mural, 800, 600)
        assert result.shape == (600, 800, 3)

    def test_mural_upscale(self):
        """Small mural upscaled to a large canvas."""
        mural = np.full((10, 10, 3), 77, dtype=np.uint8)
        result = tile_mural(mural, 400, 300)
        assert result.shape == (300, 400, 3)

    def test_mural_downscale(self):
        """Large mural downscaled to small canvas."""
        mural = np.random.randint(0, 255, (2000, 3000, 3), dtype=np.uint8)
        result = tile_mural(mural, 200, 150)
        assert result.shape == (150, 200, 3)

    def test_mural_single_color_preserved(self):
        """A solid-color mural should produce a solid-color canvas at any size."""
        mural = np.full((100, 100, 3), 200, dtype=np.uint8)
        result = tile_mural(mural, 500, 400)
        # Allow small rounding from bilinear resize
        assert np.abs(result.astype(int) - 200).max() <= 2


# ─── generate_tiled_texture ───────────────────────────────────────────────────

class TestGenerateTiledTexture:
    def test_rgba_tile_converted_to_rgb(self):
        """RGBA input should be silently converted to RGB."""
        rgba = np.full((64, 64, 4), 128, dtype=np.uint8)
        result = generate_tiled_texture(
            pattern_image=rgba,
            repeat_type="straight",
            repeat_width_inches=6.0,
            repeat_height_inches=6.0,
            wall_width_px=300,
            wall_height_px=200,
            pixels_per_inch=10.0,
        )
        assert result.shape[2] == 3

    def test_half_drop_output_shape(self):
        pattern = np.full((64, 64, 3), 100, dtype=np.uint8)
        result = generate_tiled_texture(
            pattern_image=pattern,
            repeat_type="half-drop",
            repeat_width_inches=6.0,
            repeat_height_inches=6.0,
            wall_width_px=400,
            wall_height_px=300,
            pixels_per_inch=10.0,
        )
        assert result.shape == (300, 400, 3)

    def test_mural_output_shape(self):
        pattern = np.full((100, 100, 3), 50, dtype=np.uint8)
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

    def test_zero_repeat_dimensions_fallback(self):
        """Zero or very small repeat dimensions should not crash (safe fallback)."""
        pattern = np.full((64, 64, 3), 80, dtype=np.uint8)
        # Should not raise even with unusual parameters
        result = generate_tiled_texture(
            pattern_image=pattern,
            repeat_type="straight",
            repeat_width_inches=0.1,
            repeat_height_inches=0.1,
            wall_width_px=200,
            wall_height_px=150,
            pixels_per_inch=10.0,
        )
        assert result.shape == (150, 200, 3)
