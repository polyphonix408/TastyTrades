"""
Tests for homography computation service.

TEST-001: CV pipeline integration tests — perspective estimation portion.
Tests corner detection, vanishing point estimation, and homography computation.
"""
import pytest
import numpy as np

# TODO: Import once implemented
# from app.services.homography import compute_wall_homography, mask_to_quad


@pytest.mark.skip(reason="Not yet implemented — implement CORE-003 first")
def test_mask_to_quad_rectangle():
    """A rectangular mask should produce 4 corners in TL/TR/BR/BL order."""
    # TODO: Create a rectangular mask, verify 4 corners are approximately at the corners
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-003 first")
def test_homography_preserves_lines():
    """A grid pattern warped by the homography should have converging lines."""
    # TODO: Warp a test grid, verify lines converge toward vanishing points
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-003 first")
def test_homography_invertible():
    """The computed homography should be invertible."""
    # TODO: Verify cv2.invert succeeds and the product H * H_inv ≈ identity
    pass
