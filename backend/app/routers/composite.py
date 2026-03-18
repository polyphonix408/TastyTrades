from fastapi import APIRouter, HTTPException, Depends
from app.models.composite import CompositeRequest, CompositeResponse
from app.services.compositor import render_composite
from app.config import get_settings, Settings

router = APIRouter()


@router.post("/composite", response_model=CompositeResponse)
async def composite_wallpaper(
    request: CompositeRequest,
    settings: Settings = Depends(get_settings),
):
    """
    POST /api/composite

    Given wall masks, homography matrices, and a pattern tile,
    produces the final composited room image.

    Returns:
    - Full-resolution composited JPEG
    - Processing time in milliseconds
    """
    # TODO: Implement — PIPE-004, CORE-004, CORE-005, CORE-006, CORE-007
    # 1. For each selected wall: call tiling engine to generate texture
    # 2. Warp tiled texture using homography (cv2.warpPerspective)
    # 3. Extract luminance/shading layer from original wall region
    # 4. Blend warped wallpaper with shading layer
    # 5. Composite all walls onto original image with occlusion masks
    # 6. Return CompositeResponse with JPEG data

    raise HTTPException(status_code=501, detail="Not implemented: composite endpoint")
