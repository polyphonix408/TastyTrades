"""
Request/response models for the /api/segment endpoint.
"""
from pydantic import BaseModel, Field


class SegmentationRequest(BaseModel):
    """Request body for wall segmentation (image is passed as multipart form data)."""
    pass


class WallMask(BaseModel):
    """A single detected wall with its mask and spatial data."""
    id: str = Field(description="Unique wall identifier, e.g. 'wall_0'")
    label: str = Field(description="Human-readable label, e.g. 'Left Wall'")
    # Base64-encoded PNG alpha mask
    mask_data_url: str = Field(description="Base64-encoded PNG mask image")
    # Bounding box: [x, y, width, height]
    bounding_box: list[float] = Field(description="[x, y, width, height] in image pixels")
    # Corner points: [[x0,y0], [x1,y1], [x2,y2], [x3,y3]] TL/TR/BR/BL
    corners: list[list[float]] = Field(description="4 corner points [[x,y], ...]")
    # Homography: 3x3 matrix as flat list of 9 floats (row-major)
    homography: list[float] = Field(description="3x3 homography matrix, row-major, 9 values")
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)


class SegmentationResponse(BaseModel):
    """Response from /api/segment."""
    image_width: int
    image_height: int
    walls: list[WallMask]
    # Optional depth map (base64-encoded grayscale PNG)
    depth_map: str | None = None
    processing_time_ms: float
