from __future__ import annotations

import base64
import io
import time

import cv2
import numpy as np
from fastapi import APIRouter, HTTPException, Depends, Request
from PIL import Image as PILImage
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.models.composite import CompositeRequest, CompositeResponse
from app.services.compositor import render_composite
from app.services.tiling import generate_tiled_texture
from app.services.homography import mask_to_quad
from app.config import get_settings, Settings

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


@router.post("/composite", response_model=CompositeResponse)
@limiter.limit("30/minute")
async def composite_wallpaper(
    request: Request,
    body: CompositeRequest,
    settings: Settings = Depends(get_settings),
):
    """
    POST /api/composite

    Given wall masks, homography matrices, and pattern tiles,
    produces the final composited room image.

    Returns:
    - Full-resolution composited JPEG (base64-encoded)
    - Processing time in milliseconds
    """
    t0 = time.perf_counter()

    # 1. Decode the original room photo
    try:
        original_image = _decode_image(body.original_image)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid original image: {e}")

    H, W = original_image.shape[:2]

    # 2. Decode optional depth map
    depth_map: np.ndarray | None = None
    if body.depth_map:
        try:
            depth_img = _decode_image(body.depth_map)
            if depth_img.ndim == 3:
                depth_map = depth_img[:, :, 0].astype(np.float32) / 255.0
            else:
                depth_map = depth_img.astype(np.float32) / 255.0
            depth_map = cv2.resize(depth_map, (W, H), interpolation=cv2.INTER_LINEAR)
        except Exception:
            depth_map = None  # Depth is optional; proceed without it

    # 3. For each wall: decode mask, pattern, build homography, tile texture
    wall_selections: dict[str, np.ndarray] = {}
    wall_masks: dict[str, np.ndarray] = {}
    homographies: dict[str, np.ndarray] = {}

    for wall_input in body.walls:
        wall_id = wall_input.wall_id

        # Decode wall mask
        try:
            mask_img = _decode_image(wall_input.mask_data_url)
            if mask_img.ndim == 3:
                mask = mask_img[:, :, 0] > 127
            else:
                mask = mask_img > 127
            mask = cv2.resize(
                mask.astype(np.uint8), (W, H), interpolation=cv2.INTER_NEAREST
            ).astype(bool)
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid mask for wall {wall_id}: {e}",
            )

        # Decode pattern tile
        try:
            pattern_tile = _decode_image(wall_input.pattern_tile_data_url)
        except Exception as e:
            raise HTTPException(
                status_code=400,
                detail=f"Invalid pattern tile for wall {wall_id}: {e}",
            )

        # Reconstruct 3x3 homography from flat list
        if len(wall_input.homography) != 9:
            raise HTTPException(
                status_code=400,
                detail=f"Homography for wall {wall_id} must have 9 values",
            )
        H_mat = np.array(wall_input.homography, dtype=np.float64).reshape(3, 3)

        # Compute texture dimensions matching the homography's dst_rect (edge-length
        # based), NOT the bounding box.  The homography H maps a flat rect of exactly
        # w×h pixels to the wall quad, so the tiled texture must also be w×h.
        # Using bounding-box dimensions instead causes a non-uniform scale mismatch
        # between X and Y, which makes the pattern appear at the wrong angle.
        try:
            quad = mask_to_quad(mask)
            tl, tr, br, bl = quad
            wall_w_px = int(max(np.linalg.norm(tr - tl), np.linalg.norm(br - bl)))
            wall_h_px = int(max(np.linalg.norm(bl - tl), np.linalg.norm(br - tr)))
            wall_w_px = max(wall_w_px, 1)
            wall_h_px = max(wall_h_px, 1)
        except ValueError:
            # Fallback: bounding box (flat front-facing walls only)
            rows_any = np.any(mask, axis=1)
            cols_any = np.any(mask, axis=0)
            wall_h_px = int(rows_any.sum()) if rows_any.any() else H
            wall_w_px = int(cols_any.sum()) if cols_any.any() else W

        # Generate tiled texture
        pm = wall_input.pattern_metadata
        try:
            tiled = generate_tiled_texture(
                pattern_image=pattern_tile,
                repeat_type=pm.repeat_type,
                repeat_width_inches=pm.repeat_width,
                repeat_height_inches=pm.repeat_height,
                wall_width_px=wall_w_px,
                wall_height_px=wall_h_px,
                pixels_per_inch=body.pixels_per_inch,
            )
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Tiling failed for wall {wall_id}: {e}",
            )

        wall_selections[wall_id] = tiled
        wall_masks[wall_id] = mask
        homographies[wall_id] = H_mat

    # 4. Render composite
    try:
        composited = render_composite(
            original_image=original_image,
            wall_selections=wall_selections,
            wall_masks=wall_masks,
            homographies=homographies,
            depth_map=depth_map,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Composite rendering failed: {e}")

    # 5. Encode result as base64 JPEG
    result_b64 = _encode_jpeg_b64(composited, quality=90)

    elapsed = (time.perf_counter() - t0) * 1000
    return CompositeResponse(
        composited_image=result_b64,
        processing_time_ms=round(elapsed, 1),
    )


# --- helpers ------------------------------------------------------------------

def _decode_image(data_url_or_b64: str) -> np.ndarray:
    """Decode a base64-encoded image (data URL or raw base64) to an RGB numpy array."""
    if "," in data_url_or_b64:
        b64_data = data_url_or_b64.split(",", 1)[1]
    else:
        b64_data = data_url_or_b64

    img_bytes = base64.b64decode(b64_data)
    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_UNCHANGED)

    if img is None:
        raise ValueError("cv2.imdecode returned None — invalid image data")

    if img.ndim == 2:
        return img  # Grayscale — return as-is (masks/depth)
    if img.shape[2] == 4:
        img = cv2.cvtColor(img, cv2.COLOR_BGRA2RGB)
    else:
        img = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    return img


def _encode_jpeg_b64(image: np.ndarray, quality: int = 90) -> str:
    """Encode an RGB numpy array as a base64 JPEG data URL."""
    bgr = cv2.cvtColor(image, cv2.COLOR_RGB2BGR)
    success, buf = cv2.imencode(".jpg", bgr, [cv2.IMWRITE_JPEG_QUALITY, quality])
    if not success:
        raise RuntimeError("JPEG encoding failed")
    b64 = base64.b64encode(buf.tobytes()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"
