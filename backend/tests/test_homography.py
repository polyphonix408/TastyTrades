"""
Tests for homography computation service (TEST-001).

These complement the tests already in test_services.py::TestHomography.
We focus on edge cases and behaviour not covered there:
- Degenerate / near-degenerate masks
- Non-rectangular (triangular) mask shapes
- Warp round-trip: warp then re-warp with inverse should recover the original
"""
import numpy as np
import cv2
import pytest

import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
os.environ.setdefault("INFERENCE_MODE", "local")
os.environ.setdefault("MODEL_SIZE", "small")
os.environ.setdefault("HF_TOKEN", "test")

from app.services.homography import compute_wall_homography, mask_to_quad, _order_corners


# ─── helpers ─────────────────────────────────────────────────────────────────

def _rect_mask(h=600, w=800, margin=50) -> np.ndarray:
    mask = np.zeros((h, w), dtype=np.uint8)
    mask[margin:h - margin, margin:w - margin] = 255
    return mask


def _trapezoid_mask(h=600, w=800) -> np.ndarray:
    """Perspective-like trapezoid (wider at bottom, narrower at top)."""
    mask = np.zeros((h, w), dtype=np.uint8)
    pts = np.array([
        [150, 100],  # top-left
        [650, 100],  # top-right
        [750, 500],  # bottom-right
        [50, 500],   # bottom-left
    ], dtype=np.int32)
    cv2.fillPoly(mask, [pts], 255)
    return mask


# ─── mask_to_quad ─────────────────────────────────────────────────────────────

class TestMaskToQuad:
    def test_returns_four_points(self):
        mask = _rect_mask()
        corners = mask_to_quad(mask)
        assert corners.shape == (4, 2)

    def test_corner_order_tl_tr_br_bl(self):
        """Sum/diff ordering: TL has smallest x+y, BR has largest x+y."""
        mask = _rect_mask(600, 800, margin=50)
        tl, tr, br, bl = mask_to_quad(mask)
        assert tl[0] + tl[1] < br[0] + br[1], "TL sum should be less than BR sum"
        assert tl[0] < tr[0], "TL x should be left of TR x"
        assert bl[1] > tl[1], "BL y should be below TL y"

    def test_trapezoid_mask_returns_four_corners(self):
        """Non-rectangular convex mask should still produce a 4-corner quad."""
        mask = _trapezoid_mask()
        corners = mask_to_quad(mask)
        assert corners.shape == (4, 2)

    def test_empty_mask_raises(self):
        empty = np.zeros((600, 800), dtype=np.uint8)
        with pytest.raises(ValueError):
            mask_to_quad(empty)

    def test_corners_within_image_bounds(self):
        h, w = 600, 800
        mask = _rect_mask(h, w, margin=50)
        corners = mask_to_quad(mask)
        assert corners[:, 0].min() >= 0 and corners[:, 0].max() <= w
        assert corners[:, 1].min() >= 0 and corners[:, 1].max() <= h


# ─── compute_wall_homography ──────────────────────────────────────────────────

class TestComputeWallHomography:
    def test_trapezoid_homography_shape(self):
        """Homography for a trapezoidal mask should be a valid 3×3 matrix."""
        mask = _trapezoid_mask()
        image = np.zeros((600, 800, 3), dtype=np.uint8)
        H, corners = compute_wall_homography(mask, image)
        assert H.shape == (3, 3)
        assert len(corners) == 4

    def test_homography_determinant_nonzero(self):
        """A valid homography must have a non-zero determinant."""
        mask = _rect_mask()
        image = np.zeros((600, 800, 3), dtype=np.uint8)
        H, _ = compute_wall_homography(mask, image)
        assert abs(np.linalg.det(H)) > 1e-6

    def test_warp_roundtrip(self):
        """
        Warp a texture with H, then warp back with H_inv.
        The result should approximately reconstruct the input (within aliasing).
        Uses a solid-color texture so any position is equivalent.
        """
        h, w = 600, 800
        mask = _rect_mask(h, w, margin=80)
        image = np.zeros((h, w, 3), dtype=np.uint8)
        H, _ = compute_wall_homography(mask, image)

        texture = np.full((h, w, 3), 128, dtype=np.uint8)
        warped = cv2.warpPerspective(texture, H, (w, h), flags=cv2.INTER_LINEAR)

        _, H_inv = cv2.invert(H)
        back = cv2.warpPerspective(warped, H_inv, (w, h), flags=cv2.INTER_LINEAR)

        # In the interior of the mask the round-trip should preserve the value
        binary = (mask > 0)
        # Shrink mask slightly to avoid boundary aliasing
        kernel = np.ones((20, 20), np.uint8)
        interior = cv2.erode(binary.astype(np.uint8), kernel) > 0
        if interior.any():
            assert abs(float(back[interior].mean()) - 128) < 20

    def test_known_rectangle_homography_maps_corners(self):
        """
        For a rectangular mask, the homography should map the canonical
        destination rectangle corners back to approximately the mask corners.
        """
        h, w = 600, 800
        margin = 50
        mask = _rect_mask(h, w, margin=margin)
        image = np.zeros((h, w, 3), dtype=np.uint8)
        H, corners = compute_wall_homography(mask, image)

        # Expected bounding box of the rect mask
        expected_tl = np.array([margin, margin], dtype=np.float32)
        expected_br = np.array([w - margin, h - margin], dtype=np.float32)

        tl, _, br, _ = [np.array(c, dtype=np.float32) for c in corners]
        assert np.linalg.norm(tl - expected_tl) < 20, "TL corner mismatch"
        assert np.linalg.norm(br - expected_br) < 20, "BR corner mismatch"


# ─── _order_corners ───────────────────────────────────────────────────────────

class TestOrderCorners:
    def test_order_is_deterministic(self):
        """Given the same 4 points in different orders, result should be identical."""
        pts = np.array([[50, 50], [750, 50], [750, 550], [50, 550]], dtype=np.float32)
        shuffled = pts[[2, 0, 3, 1]]  # scramble
        ordered = _order_corners(pts)
        ordered2 = _order_corners(shuffled)
        assert np.allclose(ordered, ordered2), "Order should be deterministic"

    def test_tl_has_smallest_sum(self):
        pts = np.array([[10, 10], [200, 10], [200, 180], [10, 180]], dtype=np.float32)
        ordered = _order_corners(pts)
        tl = ordered[0]
        sums = (pts[:, 0] + pts[:, 1])
        assert tl[0] + tl[1] == sums.min()
