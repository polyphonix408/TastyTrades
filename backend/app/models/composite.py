"""
Request/response models for the /api/composite endpoint.
"""
from pydantic import BaseModel, Field
from app.models.pattern import PatternMetadata


class WallCompositeInput(BaseModel):
    """Input for a single wall in the composite request."""
    wall_id: str
    # Base64-encoded PNG mask
    mask_data_url: str
    # 3x3 homography matrix (row-major, 9 values)
    homography: list[float]
    # Base64-encoded pattern tile image
    pattern_tile_data_url: str
    pattern_metadata: PatternMetadata


class CompositeRequest(BaseModel):
    """Request body for /api/composite."""
    # Base64-encoded original room photo
    original_image: str = Field(description="Base64-encoded original room photo (JPEG/PNG)")
    # Image dimensions
    image_width: int
    image_height: int
    # Walls to composite
    walls: list[WallCompositeInput]
    # Optional depth map for occlusion refinement
    depth_map: str | None = None
    # Calibrated pixels per inch (from CORE-009, or default estimate)
    pixels_per_inch: float = Field(default=40.0, gt=0)


class CompositeResponse(BaseModel):
    """Response from /api/composite."""
    # Base64-encoded composited image (JPEG)
    composited_image: str
    processing_time_ms: float
