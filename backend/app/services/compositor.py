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
) -> np.ndarray:
    """
    Composite wallpaper onto walls in the original room photo.

    Args:
        original_image: (H, W, 3) RGB uint8
        wall_selections: Mapping of wall_id to tiled texture (H, W, 3)
        wall_masks: Mapping of wall_id to binary wall mask (H, W)
        homographies: Mapping of wall_id to 3x3 homography matrix
        depth_map: Optional (H, W) depth map for occlusion refinement

    Returns:
        Composited image (H, W, 3) RGB uint8
    """
    # TODO: Implement — CORE-005, CORE-006, CORE-007
    # For each selected wall:
    #   1. warp_texture() — perspective warp the tiled texture
    #   2. extract_shading_layer() — get luminance map from original wall
    #   3. blend_with_shading() — multiply/soft-light blend
    #   4. compute_occlusion_mask() — foreground objects from depth/SAM
    #   5. composite_layer() — alpha blend within wall mask, respect occlusion

    raise NotImplementedError("render_composite not yet implemented")


def warp_texture(
    texture: np.ndarray,
    homography: np.ndarray,
    output_size: tuple[int, int],
) -> np.ndarray:
    """
    Apply perspective warp to a texture using cv2.warpPerspective.

    Args:
        texture: Source tiled texture (H_tex, W_tex, 3)
        homography: 3x3 homography matrix (from flat rect to wall quad)
        output_size: (width, height) of output image

    Returns:
        Warped texture (H, W, 3) in the output image coordinate space
    """
    # TODO: Implement — cv2.warpPerspective(texture, homography, output_size)
    raise NotImplementedError


def extract_shading_layer(
    original_wall_region: np.ndarray,
) -> np.ndarray:
    """
    Extract the luminance/shading layer from the original wall region.
    This captures shadows, light gradients, and ambient occlusion.

    Returns a grayscale image (H, W) as float32 in [0, 2] range
    (1.0 = neutral, <1.0 = shadow, >1.0 = highlight)
    """
    # TODO: Implement — CORE-006
    # Convert to LAB colorspace, extract L channel, normalize to shading map
    raise NotImplementedError


def blend_with_shading(
    wallpaper: np.ndarray,
    shading: np.ndarray,
    mode: str = "multiply",
) -> np.ndarray:
    """
    Apply the shading layer on top of the warped wallpaper.

    Args:
        wallpaper: Warped wallpaper (H, W, 3) float32 [0, 1]
        shading: Shading layer (H, W) float32 [0, 2]
        mode: "multiply" or "soft-light"

    Returns:
        Shaded wallpaper (H, W, 3) float32 [0, 1]
    """
    # TODO: Implement — CORE-006
    raise NotImplementedError


def compute_occlusion_mask(
    wall_mask: np.ndarray,
    depth_map: np.ndarray | None,
    wall_depth_percentile: float = 75.0,
) -> np.ndarray:
    """
    Compute occlusion mask — regions within the wall boundary that
    should NOT receive wallpaper because they're foreground objects.

    Uses depth map to identify pixels closer than the wall plane.

    Returns:
        Occlusion mask (H, W) bool — True where wallpaper should be hidden
    """
    # TODO: Implement — CORE-007, CORE-008
    raise NotImplementedError
