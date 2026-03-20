"""
Homography computation service.

Handles CORE-003: Perspective plane estimation — compute the 3D plane and
homography matrix for each detected wall so patterns tile correctly in perspective.

Pipeline:
1. Given a wall mask, detect the wall boundary polygon (corner points).
2. Approximate boundary as a quadrilateral (4 corner points).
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
        - homography: 3×3 numpy float64 array (maps flat rect → wall quad in image space)
        - corners: List of 4 (x, y) corner points ordered [TL, TR, BR, BL]

    Raises:
        ValueError: if the wall boundary cannot be determined
    """
    corners = mask_to_quad(mask)  # shape (4, 2), float32, order: TL, TR, BR, BL

    tl, tr, br, bl = corners
    w = int(max(
        np.linalg.norm(tr - tl),
        np.linalg.norm(br - bl),
    ))
    h = int(max(
        np.linalg.norm(bl - tl),
        np.linalg.norm(br - tr),
    ))
    w = max(w, 1)
    h = max(h, 1)

    # Destination: flat rectangle in texture space
    dst_rect = np.array([
        [0, 0],
        [w - 1, 0],
        [w - 1, h - 1],
        [0, h - 1],
    ], dtype=np.float32)

    # H maps from flat rect (texture space) → wall quad (image space)
    H, _ = cv2.findHomography(dst_rect, corners.astype(np.float32), method=0)

    if H is None:
        raise ValueError("findHomography failed — wall corners may be degenerate")

    corners_list = [(int(p[0]), int(p[1])) for p in corners]
    return H, corners_list


def mask_to_quad(mask: np.ndarray) -> np.ndarray:
    """
    Convert a binary wall mask to a 4-point quadrilateral.
    Returns corners as numpy array shape (4, 2) ordered: TL, TR, BR, BL.
    """
    mask_u8 = (mask > 0).astype(np.uint8) * 255
    contours, _ = cv2.findContours(mask_u8, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

    if not contours:
        raise ValueError("No contours found in wall mask")

    # Use the largest contour; convex hull smooths jagged SAM edges
    contour = max(contours, key=cv2.contourArea)
    hull = cv2.convexHull(contour)

    # Try to approximate to 4 corners
    epsilon = 0.02 * cv2.arcLength(hull, True)
    approx = cv2.approxPolyDP(hull, epsilon, True)
    pts = approx.reshape(-1, 2).astype(np.float32)

    if len(pts) != 4:
        pts = _four_extreme_corners(hull.reshape(-1, 2).astype(np.float32))

    return _order_corners(pts)


def detect_vanishing_points(
    mask: np.ndarray,
    image: np.ndarray,
) -> list[tuple[float, float]]:
    """
    Detect vanishing points from the dominant line directions in the wall region.
    Uses Hough line detection on the masked edge image.
    """
    mask_u8 = (mask > 0).astype(np.uint8) * 255
    gray = cv2.cvtColor(image, cv2.COLOR_RGB2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    edges_masked = cv2.bitwise_and(edges, edges, mask=mask_u8)

    lines = cv2.HoughLinesP(
        edges_masked, 1, np.pi / 180,
        threshold=50, minLineLength=30, maxLineGap=10,
    )

    if lines is None:
        return []

    h_lines = []
    for line in lines:
        x1, y1, x2, y2 = line[0]
        angle = np.degrees(np.arctan2(y2 - y1, x2 - x1))
        if abs(angle) < 30:
            h_lines.append(line[0])

    vp = _estimate_vanishing_point(h_lines)
    return [vp] if vp is not None else []


# ─── private helpers ─────────────────────────────────────────────────────────

def _four_extreme_corners(pts: np.ndarray) -> np.ndarray:
    """Return the 4 extreme corners (top, right, bottom, left) of a point set."""
    top = pts[pts[:, 1].argmin()]
    bottom = pts[pts[:, 1].argmax()]
    left = pts[pts[:, 0].argmin()]
    right = pts[pts[:, 0].argmax()]
    return np.array([top, right, bottom, left], dtype=np.float32)


def _order_corners(pts: np.ndarray) -> np.ndarray:
    """
    Order 4 corner points as [TL, TR, BR, BL].
    Uses sum/diff method: TL has smallest x+y, BR has largest x+y.
    """
    pts = pts.reshape(4, 2)
    rect = np.zeros((4, 2), dtype=np.float32)
    s = pts.sum(axis=1)
    rect[0] = pts[s.argmin()]      # TL: smallest x+y
    rect[2] = pts[s.argmax()]      # BR: largest x+y
    diff = np.diff(pts, axis=1).ravel()
    rect[1] = pts[diff.argmin()]   # TR: smallest y-x
    rect[3] = pts[diff.argmax()]   # BL: largest y-x
    return rect


def _line_intersection(line1: list, line2: list) -> tuple[float, float] | None:
    """Find the intersection of two lines, each as [x1, y1, x2, y2]."""
    x1, y1, x2, y2 = line1
    x3, y3, x4, y4 = line2
    denom = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4)
    if abs(denom) < 1e-6:
        return None
    t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / denom
    return (x1 + t * (x2 - x1), y1 + t * (y2 - y1))


def _estimate_vanishing_point(lines: list) -> tuple[float, float] | None:
    """Estimate a vanishing point by median of pairwise line intersections."""
    if len(lines) < 2:
        return None
    points = []
    for i in range(min(len(lines), 10)):
        for j in range(i + 1, min(len(lines), 10)):
            pt = _line_intersection(lines[i], lines[j])
            if pt is not None:
                points.append(pt)
    if not points:
        return None
    pts = np.array(points)
    return (float(np.median(pts[:, 0])), float(np.median(pts[:, 1])))
