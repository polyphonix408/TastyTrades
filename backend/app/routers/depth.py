from fastapi import APIRouter, File, UploadFile, HTTPException, Depends
from app.services.depth import estimate_depth
from app.config import get_settings, Settings

router = APIRouter()


@router.post("/depth")
async def depth_estimation(
    image: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
):
    """
    POST /api/depth

    Accepts a room photo and returns a monocular depth map using DepthAnything V2.
    Used to refine occlusion ordering between walls and foreground objects.

    Returns:
    - Depth map as base64-encoded grayscale PNG
    - Image dimensions
    """
    # TODO: Implement — PIPE-003, CORE-008
    # 1. Preprocess image
    # 2. Run DepthAnything V2 inference
    # 3. Return depth map as normalized grayscale PNG

    raise HTTPException(status_code=501, detail="Not implemented: depth endpoint")
