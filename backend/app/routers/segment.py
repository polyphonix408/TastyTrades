from __future__ import annotations

import base64
import io
import time

import cv2
import numpy as np
from fastapi import APIRouter, File, UploadFile, HTTPException, Depends, Request
from fastapi.responses import JSONResponse
from PIL import Image as PILImage
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.models.segment import SegmentationResponse, WallMask
from app.services.preprocessing import preprocess_image, ImageValidationError
from app.services.wall_detector import detect_walls
from app.services.homography import compute_wall_homography
from app.services.cache import image_cache_key, get_cached_segmentation, set_cached_segmentation
from app.config import get_settings, Settings

router = APIRouter()
limiter = Limiter(key_func=get_remote_address)


@router.post("/segment", response_model=SegmentationResponse)
@limiter.limit("10/minute")
async def segment_walls(
    request: Request,
    image: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
):
    """
    POST /api/segment

    Accepts a room photo and returns wall segmentation masks.
    Uses SAM 2 for automatic wall detection.

    Returns:
    - Wall masks (base64-encoded PNG)
    - Corner points for each wall
    - Homography matrices for perspective warping
    - Wall labels (Left Wall, Center Wall, Right Wall)
    - X-Cache header: HIT if result served from cache, MISS if SAM2 ran
    """
    t0 = time.perf_counter()

    # 1. Read uploaded image bytes
    image_bytes = await image.read()

    # PIPE-005: check cache before running SAM2
    cache_key = image_cache_key(image_bytes)
    cached = get_cached_segmentation(cache_key)
    if cached is not None:
        # Serve from cache — add X-Cache: HIT header
        return JSONResponse(
            content=cached,
            headers={"X-Cache": "HIT"},
        )

    # Cache miss — run the full pipeline
    try:
        img_array = preprocess_image(
            image_bytes,
            max_dimension=settings.max_image_dimension,
            max_file_size_mb=settings.max_upload_size_mb,
        )
    except ImageValidationError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Image processing failed: {e}")

    H, W = img_array.shape[:2]

    # 2. Detect walls using SAM 2
    try:
        walls = detect_walls(
            img_array,
            inference_mode=settings.inference_mode,
            model_size=settings.model_size,
            hf_token=settings.hf_token,
        )
    except RuntimeError as e:
        raise HTTPException(status_code=503, detail=f"Wall detection failed: {e}")

    if not walls:
        # Return empty response — frontend should prompt user to retry or upload
        # a different photo. Not a server error.
        elapsed = (time.perf_counter() - t0) * 1000
        result = SegmentationResponse(
            image_width=W,
            image_height=H,
            walls=[],
            processing_time_ms=elapsed,
        )
        # Cache the empty result too so repeated uploads of the same no-wall image are fast
        set_cached_segmentation(cache_key, result.model_dump())
        return JSONResponse(content=result.model_dump(), headers={"X-Cache": "MISS"})

    # 3. For each detected wall, compute homography and encode mask
    wall_masks: list[WallMask] = []

    for wall in walls:
        # Compute homography and corners from mask
        try:
            H_mat, corners = compute_wall_homography(wall.mask, img_array)
        except ValueError:
            # Skip walls where homography computation fails
            continue

        # Encode mask as base64 PNG
        mask_png = _encode_mask_png(wall.mask, W, H)

        # Bounding box from mask
        rows = np.any(wall.mask, axis=1)
        cols = np.any(wall.mask, axis=0)
        rmin = int(np.argmax(rows))
        rmax = int(len(rows) - 1 - np.argmax(rows[::-1]))
        cmin = int(np.argmax(cols))
        cmax = int(len(cols) - 1 - np.argmax(cols[::-1]))
        bbox = [float(cmin), float(rmin), float(cmax - cmin), float(rmax - rmin)]

        # Flatten 3x3 homography to list of 9 floats (row-major)
        h_flat = H_mat.flatten().tolist()

        # Corners as [[x, y], ...]
        corners_list = [[float(x), float(y)] for x, y in corners]

        wall_masks.append(WallMask(
            id=wall.id,
            label=wall.label,
            mask_data_url=mask_png,
            bounding_box=bbox,
            corners=corners_list,
            homography=h_flat,
            confidence=wall.confidence,
        ))

    elapsed = (time.perf_counter() - t0) * 1000
    result = SegmentationResponse(
        image_width=W,
        image_height=H,
        walls=wall_masks,
        processing_time_ms=round(elapsed, 1),
    )

    # Store in LRU cache for future requests with the same image
    set_cached_segmentation(cache_key, result.model_dump())

    return JSONResponse(content=result.model_dump(), headers={"X-Cache": "MISS"})


# --- helpers ------------------------------------------------------------------

def _encode_mask_png(mask: np.ndarray, width: int, height: int) -> str:
    """Encode a boolean mask as a base64-encoded grayscale PNG data URL."""
    mask_u8 = (mask > 0).astype(np.uint8) * 255
    pil_mask = PILImage.fromarray(mask_u8, mode="L")
    buf = io.BytesIO()
    pil_mask.save(buf, format="PNG", optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/png;base64,{b64}"
