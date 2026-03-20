"""
Tests for the composite rendering service (TEST-001).

These complement test_services.py::TestCompositor.
We focus on: shading accuracy, occlusion masking, feathering, shading_strength.
"""
import numpy as np
import cv2
import pytest
import sys, os

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("INFERENCE_MODE", "local")
os.environ.setdefault("MODEL_SIZE", "small")
os.environ.setdefault("HF_TOKEN", "test")

from app.services.compositor import (
    render_composite,
    warp_texture,
    extract_shading_layer,
    blend_with_shading,
    compute_occlusion_mask,
    _feather_mask,
)


# ─── helpers ──────────────────────────────────────────────────────────────────

def _rect_mask(h=200, w=300, margin=20) -> np.ndarray:
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[margin:h - margin, margin:w - margin] = 255
    return mask


def _solid_image(h=200, w=300, val=180) -> np.ndarray:
    return np.full((h, w, 3), val, dtype=np.uint8)


def _identity_homography(h=200, w=300) -> np.ndarray:
    src = np.array([[0, 0], [w - 1, 0], [w - 1, h - 1], [0, h - 1]], dtype=np.float32)
    H, _ = cv2.findHomography(src, src)
    return H


# ─── extract_shading_layer ───────────────────────────────────────────────────

class TestExtractShadingLayer:
    def test_uniform_wall_shading_mean_near_one(self):
        """
        QUALITY-002: On a uniformly-lit wall region, shading mean within the
        mask should be close to 1.0 (within ±0.05).
        """
        image = _solid_image(200, 300, val=180)
        mask = _rect_mask(200, 300, margin=20)
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        wall_pixels = shading[binary == 1]
        mean_shading = float(wall_pixels.mean())
        assert abs(mean_shading - 1.0) < 0.05, f"Mean shading {mean_shading:.4f} should be near 1.0"

    def test_shading_shape_matches_image(self):
        image = _solid_image(200, 300)
        mask = _rect_mask(200, 300)
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        assert shading.shape == (200, 300, 1)

    def test_shading_dtype_float32(self):
        image = _solid_image()
        mask = _rect_mask()
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        assert shading.dtype == np.float32

    def test_shading_clipped_to_valid_range(self):
        """Shading values should be in [0.1, 2.0] per the clip in the implementation."""
        image = np.random.randint(0, 255, (200, 300, 3), dtype=np.uint8)
        mask = _rect_mask(200, 300)
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        assert float(shading.min()) >= 0.0
        assert float(shading.max()) <= 2.01  # small tolerance for floating point

    def test_empty_mask_returns_ones(self):
        """Empty mask should return a ones array (neutral shading)."""
        image = _solid_image()
        empty = np.zeros((200, 300), dtype=np.uint8)
        shading = extract_shading_layer(image, empty)
        assert np.allclose(shading, 1.0)

    def test_neutral_outside_mask(self):
        """Pixels outside the wall mask should have shading=1.0."""
        image = _solid_image()
        mask = _rect_mask(200, 300, margin=50)
        binary = (mask > 0).astype(np.uint8)
        shading = extract_shading_layer(image, binary)
        outside = shading[binary == 0]
        assert np.allclose(outside, 1.0), "Outside-mask pixels should be neutral (1.0)"


# ─── blend_with_shading ───────────────────────────────────────────────────────

class TestBlendWithShading:
    def test_multiply_neutral_shading_unchanged(self):
        """Multiplying by shading=1.0 everywhere should return wallpaper unchanged."""
        wallpaper = np.full((100, 100, 3), 0.5, dtype=np.float32)
        shading = np.ones((100, 100, 1), dtype=np.float32)
        result = blend_with_shading(wallpaper, shading, mode="multiply")
        assert np.allclose(result, wallpaper, atol=1e-5)

    def test_multiply_dark_shading_darkens(self):
        """Shading < 1 should darken the wallpaper."""
        wallpaper = np.full((100, 100, 3), 0.8, dtype=np.float32)
        shading = np.full((100, 100, 1), 0.5, dtype=np.float32)
        result = blend_with_shading(wallpaper, shading, mode="multiply")
        assert float(result.mean()) < float(wallpaper.mean())

    def test_result_clipped_to_01(self):
        """Result should always be in [0, 1]."""
        wallpaper = np.random.rand(100, 100, 3).astype(np.float32)
        shading = np.random.rand(100, 100, 1).astype(np.float32) * 2
        result = blend_with_shading(wallpaper, shading, mode="multiply")
        assert float(result.min()) >= 0.0
        assert float(result.max()) <= 1.0

    def test_soft_light_mode_neutral_shading_unchanged(self):
        """soft-light with shading=0.5 (neutral for that mode) should be close to original."""
        wallpaper = np.full((50, 50, 3), 0.5, dtype=np.float32)
        shading = np.full((50, 50, 1), 0.5, dtype=np.float32)
        result = blend_with_shading(wallpaper, shading, mode="soft-light")
        # soft-light at b=0.5 yields 2a*0.5 + a*a*(1-1) = a — exactly unchanged
        assert np.allclose(result, wallpaper, atol=1e-4)


# ─── compute_occlusion_mask ───────────────────────────────────────────────────

class TestComputeOcclusionMask:
    def test_no_depth_map_returns_all_false(self):
        mask = _rect_mask(200, 300, margin=20)
        binary = (mask > 0).astype(np.uint8)
        occlusion = compute_occlusion_mask(binary, depth_map=None)
        assert not occlusion.any()

    def test_foreground_object_marked_occluded(self):
        """
        Pixels in the wall region that are much closer (higher depth value)
        than the wall plane should be marked as occluded.
        """
        h, w = 200, 300
        mask = _rect_mask(h, w, margin=20)
        binary = (mask > 0).astype(np.uint8)

        # Depth map: wall = ~0.5 (far), foreground object = ~0.9 (close)
        # In our convention, lower depth = farther from camera (wall),
        # higher depth = closer to camera (foreground).
        # compute_occlusion_mask uses: occluded = inside_wall AND depth < threshold
        # where threshold = wall_plane_depth * 0.85
        # So we need lower values to represent CLOSE objects.
        # Looking at the implementation: wall_plane_depth = Nth percentile of wall depths
        # occluded = binary & (depth_map < threshold = wall_plane_depth * 0.85)
        # So "close" = LOW depth value.  Let's set wall = 0.5, foreground = 0.2 (lower = closer).
        depth = np.full((h, w), 0.5, dtype=np.float32)
        # Place a "foreground object" (closer = lower value) inside the wall mask
        depth[80:120, 120:180] = 0.2  # close object inside wall region

        occlusion = compute_occlusion_mask(binary, depth_map=depth)
        # The close-object region inside the wall should be occluded
        assert occlusion[80:120, 120:180].any(), "Close foreground region should be occluded"

    def test_wall_region_not_all_occluded(self):
        """Most of the wall (far from camera) should not be occluded."""
        h, w = 200, 300
        mask = _rect_mask(h, w, margin=20)
        binary = (mask > 0).astype(np.uint8)
        # Uniform depth — nothing should be occluded
        depth = np.full((h, w), 0.5, dtype=np.float32)
        occlusion = compute_occlusion_mask(binary, depth_map=depth)
        occlusion_rate = float(occlusion[binary == 1].mean())
        assert occlusion_rate < 0.5, "Uniform-depth wall should not be mostly occluded"


# ─── _feather_mask ───────────────────────────────────────────────────────────

def _binary_mask(h=100, w=100, margin=20) -> np.ndarray:
    """Binary mask (0/1 values) matching what _feather_mask expects."""
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[margin:h - margin, margin:w - margin] = 1
    return mask


class TestFeatherMask:
    def test_zero_radius_returns_unchanged_float(self):
        """radius=0 should return the mask as float32 without modification."""
        mask = _binary_mask(100, 100, margin=10)
        result = _feather_mask(mask, radius=0)
        assert result.dtype == np.float32
        assert np.allclose(result, mask.astype(np.float32))

    def test_feathered_edges_between_zero_and_one(self):
        """After feathering, edge pixels should have values strictly between 0 and 1."""
        mask = _binary_mask(100, 100, margin=20)
        result = _feather_mask(mask, radius=4)
        # A pixel just inside the top edge of the mask (row=20) should be feathered below 1
        assert float(result[20, 50]) < 1.0, "Edge pixel should be feathered below 1.0"
        # A pixel just outside the top edge (row=19) should get Gaussian spillover > 0
        assert float(result[19, 50]) > 0.0, "Pixel just outside mask should get feathering"

    def test_feathered_interior_is_one(self):
        """Deep interior pixels (far from edges) should be 1.0 after feathering."""
        mask = _binary_mask(200, 300, margin=30)
        result = _feather_mask(mask, radius=4)
        # Center pixel is far from all edges
        assert abs(float(result[100, 150]) - 1.0) < 0.01

    def test_feathered_exterior_near_zero(self):
        """Deep exterior pixels should be 0 (or very close) after feathering."""
        mask = _binary_mask(200, 300, margin=30)
        result = _feather_mask(mask, radius=4)
        # Top-left corner is far from mask
        assert float(result[0, 0]) < 0.01

    def test_output_clipped_to_01(self):
        mask = np.ones((100, 100), dtype=np.uint8)
        result = _feather_mask(mask, radius=6)
        assert float(result.min()) >= 0.0
        assert float(result.max()) <= 1.0


# ─── render_composite with shading_strength ──────────────────────────────────

class TestRenderCompositeQuality:
    def _setup(self, h=200, w=300):
        original = _solid_image(h, w, val=150)
        texture = np.full((h, w, 3), 50, dtype=np.uint8)  # dark blue-ish
        mask = _rect_mask(h, w, margin=20)
        H = _identity_homography(h, w)
        return original, texture, mask, H

    def test_shading_strength_zero_produces_flat_wallpaper(self):
        """
        With shading_strength=0, shading is neutral (1.0 everywhere) so the
        wallpaper appears in its pure color, unaffected by the original wall lighting.
        """
        h, w = 200, 300
        original, texture, mask, H = self._setup(h, w)
        result = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
            shading_strength=0.0,
        )
        # In the wall region (interior, away from feathered edges), result ≈ texture color
        binary = (mask > 0)
        kernel = np.ones((15, 15), np.uint8)
        interior = cv2.erode(binary.astype(np.uint8), kernel).astype(bool)
        if interior.any():
            mean_val = float(result[interior].mean())
            assert abs(mean_val - 50) < 20, f"Expected ~50 (texture), got {mean_val}"

    def test_shading_strength_one_applies_full_shading(self):
        """
        With shading_strength=1.0 vs 0.0, the results in the wall region should differ
        when the wall has non-uniform lighting.
        """
        h, w = 200, 300
        # Non-uniform original: left bright, right dark
        original = np.zeros((h, w, 3), dtype=np.uint8)
        original[:, :w//2] = 220
        original[:, w//2:] = 80

        texture = np.full((h, w, 3), 128, dtype=np.uint8)
        mask = _rect_mask(h, w, margin=20)
        H = _identity_homography(h, w)

        res0 = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
            shading_strength=0.0,
        )
        res1 = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
            shading_strength=1.0,
        )
        # Results should differ when shading_strength differs
        binary = (mask > 0)
        diff = np.abs(res0.astype(int) - res1.astype(int))
        assert diff[binary].mean() > 0.5, "Different shading_strength should produce different results"

    def test_render_composite_output_dtype_uint8(self):
        h, w = 200, 300
        original, texture, mask, H = self._setup(h, w)
        result = render_composite(
            original_image=original,
            wall_selections={"wall_0": texture},
            wall_masks={"wall_0": mask},
            homographies={"wall_0": H},
        )
        assert result.dtype == np.uint8
        assert result.shape == (h, w, 3)
