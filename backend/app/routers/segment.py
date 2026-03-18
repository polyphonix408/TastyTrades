from fastapi import APIRouter, File, UploadFile, HTTPException, Depends
from app.models.segment import SegmentationRequest, SegmentationResponse
from app.services.preprocessing import preprocess_image
from app.services.wall_detector import detect_walls
from app.config import get_settings, Settings

router = APIRouter()


@router.post("/segment", response_model=SegmentationResponse)
async def segment_walls(
    image: UploadFile = File(...),
    settings: Settings = Depends(get_settings),
):
    """
    POST /api/segment

    Accepts a room photo and returns wall segmentation masks.
    Uses SAM 2 for automatic wall detection.

    Returns:
    - Wall masks (PNG alpha channels)
    - Corner points for each wall
    - Homography matrices for perspective warping
    - Wall labels (left wall, center wall, right wall)
    """
    # TODO: Implement — PIPE-001, PIPE-002, CORE-001, CORE-002, CORE-003
    # 1. Call preprocess_image() to resize, validate, strip EXIF
    # 2. Call detect_walls() to run SAM 2 and discriminate walls
    # 3. For each wall: compute corner points and homography matrix
    # 4. Return SegmentationResponse

    raise HTTPException(status_code=501, detail="Not implemented: segment endpoint")
