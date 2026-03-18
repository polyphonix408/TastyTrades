"""
Homography computation service.

Handles CORE-003: Perspective plane estimation — compute the 3D plane and
homography matrix for each detected wall so patterns tile correctly in perspective.

Pipeline:
1. Given a wall mask, detect the wall boundary polygon (corner points).
2. Estimate vanishing points from parallel wall edges.
3. Compute a 3×3 homography matrix mapping a flat rectangle to the wall quad.
4. Return the homography for use in cv2.warpPerspective.
"""
import cv2
import numpy as np


def compute_wall_homography(
    mask: np.ndarray,
    image: np.ndarray,
) -> tuple[np.ndarray, list[tuple[int, int]]]:
    """
    Compute the homography matrix for a wall from its segmentation mask.

    Args:
        mask: Binary wall mask (H, W), dtype bool or uint8
        image: Original room photo (H, W, 3), for edge/line detection

    Returns:
        Tuple of:
        - homography: 3×3 numpy float64 array
        - corners: List of 4 (x, y) corner points in image coordinates,
                   ordered: [top-left, top-right, bottom-right, bottom-left]

    Raises:
        ValueError: if the wall boundary cannot be determined
    """
    # TODO: Implement — CORE-003
    # 1. Extract wall boundary contour from mask
    # 2. Approximate boundary as a quadrilateral (4 corner points)
    # 3. Detect vanishing points using Hough line transform on wall edges
    # 4. Refine corners using vanishing point constraints
    # 5. Compute homography: cv2.getPerspectiveTransform(src_corners, dst_rect)
    # 6. Return homography matrix and corner points

    raise NotImplementedError("compute_wall_homography not yet implemented")


def detect_vanishing_points(
    mask: np.ndarray,
    image: np.ndarray,
) -> list[tuple[float, float]]:
    """
    Detect vanishing points from the dominant line directions in the wall region.
    Used to improve homography accuracy for perspective correction.
    """
    # TODO: Implement Hough line detection + RANSAC vanishing point estimation
    raise NotImplementedError


def mask_to_quad(mask: np.ndarray) -> np.ndarray:
    """
    Convert a binary wall mask to a 4-point quadrilateral.
    Returns corners as numpy array shape (4, 2) in order: TL, TR, BR, BL.
    """
    # TODO: Implement — find convex hull, approximate to 4 points
    raise NotImplementedError
