"""
Composite rendering service.

Handles:
- CORE-005: Perspective warp and composite
- CORE-006: Lighting and shadow preservation
- CORE-007: Object occlusion handling

Pipeline per wall:
1. Take tiled wallpaper texture
2. Warp to wall perspective using cv2.warpPerspective + homography
3. Mask to wall segmentation boundary
4. Extract luminance/shading from original wall region
5. Apply shading on top using multiply/soft-light blend
6. Composite onto original image with occlusion mask
"""
import cv2
import numpy as np


def render_composite(
    original_image: np.ndarray,
    wall_selections: dict[str, np.ndarray],  # wall_id -> tiled texture
    wall_masks: dict[str, np.ndarray],        # wall_id -> binary mask
    homographies: dict[str, np.ndarray],      # wall_id -> 3x3 homography
    depth_map: np.ndarray | None = None,
    shading_strength: float = 0.6,
) -> np.ndarray:
    """
    Composite wallpaper onto walls in the original room photo.

    Args:
        original_image: (H, W, 3) RGB uint8
        wall_selections: Mapping of wall_id to tiled texture (H, W, 3)
        wall_masks: Mapping of wall_id to binary wall mask (H, W)
        homographies: Mapping of wall_id to 3x3 homography matrix
        depth_map: Optional (H, W) depth map for occlusion refinement
        shading_strength: How strongly shading is applied (0=none, 1=full).
            Default 0.6 blends 60% shading with 40% flat lighting so very
            dark or very bright walls don't over-tint the wallpaper.

    Returns:
        Composited image (H, W, 3) RGB uint8
    """
    H, W = original_image.shape[:2]
    result = original_image.astype(np.float32) / 255.0

    for wall_id, texture in wall_selections.items():
        mask = wall_masks.get(wall_id)
        H_mat = homographies.get(wall_id)

        if mask is None or H_mat is None:
            continue

        binary_mask = (mask > 0).astype(np.uint8)

        # 1. Warp the tiled texture into the wall's perspective
        warped = warp_texture(texture, H_mat, (W, H))

        # 2. Extract shading layer from the original wall region
        shading = extract_shading_layer(original_image, binary_mask)

        # 3. Apply shading to give the wallpaper realistic lighting.
        #    Mix the full shading with neutral (1.0) by shading_strength so we
        #    can tune how strongly the original lighting affects the wallpaper.
        neutral = np.ones_like(shading)
        mixed_shading = neutral + (shading - neutral) * shading_strength

        wallpaper_f = warped.astype(np.float32) / 255.0
        wallpaper_shaded = blend_with_shading(wallpaper_f, mixed_shading, mode="multiply")

        # 4. Compute occlusion mask (foreground objects in front of wall)
        occlusion = compute_occlusion_mask(binary_mask, depth_map)

        # 5. Build the final composite mask: wall area minus occluded regions
        composite_mask = binary_mask.astype(bool) & ~occlusion

        # 6. Feather mask edges for smooth compositing (QUALITY-001)
        # radius=4 gives a wider Gaussian blur for smoother edge transitions
        feathered = _feather_mask(composite_mask.astype(np.uint8), radius=4)
        alpha = feathered[:, :, np.newaxis]  # (H, W, 1)

        result = result * (1 - alpha) + wallpaper_shaded * alpha

    return np.clip(result * 255, 0, 255).astype(np.uint8)


def warp_texture(
    texture: np.ndarray,
    homography: np.ndarray,
    output_size: tuple[int, int],
) -> np.ndarray:
    """
    Apply perspective warp to a texture using cv2.warpPerspective.

    Args:
        texture: Source tiled texture (H_tex, W_tex, 3)
        homography: 3x3 homography matrix (maps flat rect → wall quad in image space)
        output_size: (width, height) of output image

    Returns:
        Warped texture (H, W, 3) in the output image coordinate space
    """
    return cv2.warpPerspective(
        texture,
        homography,
        output_size,
        flags=cv2.INTER_LINEAR,
        borderMode=cv2.BORDER_REPLICATE,
    )


def extract_shading_layer(
    original_image: np.ndarray,
    wall_mask: np.ndarray,
) -> np.ndarray:
    """
    Extract the luminance/shading layer from the original wall region.
    Captures shadows, light gradients, and ambient occlusion.

    Returns:
        Shading map (H, W, 1) as float32 in [0, 2] range.
        1.0 = neutral (no change), <1.0 = shadow, >1.0 = highlight.
    """
    H, W = original_image.shape[:2]

    # Convert to LAB to isolate luminance
    lab = cv2.cvtColor(original_image, cv2.COLOR_RGB2LAB).astype(np.float32)
    L = lab[:, :, 0]  # L channel: 0–255

    # Mean luminance within the wall region (neutral reference)
    wall_pixels = L[wall_mask > 0]
    if len(wall_pixels) == 0:
        return np.ones((H, W, 1), dtype=np.float32)

    mean_L = float(wall_pixels.mean())
    if mean_L < 1e-3:
        mean_L = 128.0

    # Shading ratio: actual / mean
    shading = L / mean_L
    shading = np.clip(shading, 0.1, 2.0)

    # Outside the wall mask, use neutral shading (1.0)
    shading = np.where(wall_mask > 0, shading, 1.0)

    return shading[:, :, np.newaxis].astype(np.float32)


def blend_with_shading(
    wallpaper: np.ndarray,
    shading: np.ndarray,
    mode: str = "multiply",
) -> np.ndarray:
    """
    Apply the shading layer on top of the warped wallpaper.

    Args:
        wallpaper: Warped wallpaper (H, W, 3) float32 [0, 1]
        shading: Shading layer (H, W, 1) float32 [0, 2]
        mode: "multiply" or "soft-light"

    Returns:
        Shaded wallpaper (H, W, 3) float32 [0, 1]
    """
    if mode == "soft-light":
        a = wallpaper
        b = np.clip(shading, 0, 1)
        result = np.where(
            b <= 0.5,
            2 * a * b + a * a * (1 - 2 * b),
            2 * a * (1 - b) + np.sqrt(np.clip(a, 1e-8, 1)) * (2 * b - 1),
        )
        return np.clip(result, 0, 1).astype(np.float32)
    else:
        # Multiply: preserves shadows, standard photorealistic approach
        result = wallpaper * np.clip(shading, 0, 2)
        return np.clip(result, 0, 1).astype(np.float32)


def compute_occlusion_mask(
    wall_mask: np.ndarray,
    depth_map: np.ndarray | None,
    wall_depth_percentile: float = 75.0,
) -> np.ndarray:
    """
    Compute occlusion mask — regions within the wall boundary that should NOT
    receive wallpaper because they are foreground objects (furniture, fixtures).

    Uses the depth map to identify pixels closer than the wall plane.

    Returns:
        Occlusion mask (H, W) bool — True where wallpaper should be hidden.
    """
    if depth_map is None:
        return np.zeros(wall_mask.shape, dtype=bool)

    binary = (wall_mask > 0)
    wall_depth_values = depth_map[binary]

    if len(wall_depth_values) == 0:
        return np.zeros(wall_mask.shape, dtype=bool)

    # Wall plane = Nth percentile depth within the wall region
    wall_plane_depth = float(np.percentile(wall_depth_values, wall_depth_percentile))

    # Occluded = inside wall mask AND closer than 85% of wall plane depth
    threshold = wall_plane_depth * 0.85
    occluded = binary & (depth_map < threshold)

    return occluded


# ─── helpers ─────────────────────────────────────────────────────────────────

def _feather_mask(mask: np.ndarray, radius: int = 2) -> np.ndarray:
    """Feather a binary mask at its edges for smooth alpha compositing."""
    if radius <= 0:
        return mask.astype(np.float32)
    ksize = radius * 2 + 1
    blurred = cv2.GaussianBlur(mask.astype(np.float32), (ksize, ksize), sigmaX=radius)
    return np.clip(blurred, 0, 1)
