"""
Image preprocessing service.

Handles PIPE-001: Image preprocessing — resize, normalize, and validate
uploaded photos before CV processing.

Responsibilities:
- Accept JPG, PNG, and HEIC formats
- Auto-rotate based on EXIF orientation data
- Resize to max 2048px on longest edge while preserving aspect ratio
- Reject images smaller than 480px or larger than 30MB
- Strip EXIF data from output images for privacy
"""
import io
from PIL import Image, ExifTags
import numpy as np


class ImageValidationError(ValueError):
    """Raised when an uploaded image fails validation."""
    pass


def preprocess_image(
    image_bytes: bytes,
    max_dimension: int = 2048,
    max_file_size_mb: int = 30,
) -> np.ndarray:
    """
    Validate and preprocess an uploaded room photo.

    Returns:
        numpy array (H, W, 3) in RGB color space, dtype uint8

    Raises:
        ImageValidationError: if the image fails validation
    """
    # TODO: Implement — PIPE-001
    # 1. Validate file size (reject > max_file_size_mb)
    # 2. Open with Pillow and validate format (JPG, PNG, HEIC)
    # 3. Validate dimensions (reject < 480px)
    # 4. Auto-rotate based on EXIF orientation
    # 5. Resize to max_dimension on longest edge
    # 6. Strip all EXIF data (save without EXIF)
    # 7. Return as numpy RGB array

    raise NotImplementedError("preprocess_image not yet implemented")


def strip_exif(image: Image.Image) -> Image.Image:
    """
    Return a copy of the image with all EXIF/metadata stripped.
    Required for user privacy (SEC-001).
    """
    # TODO: Implement EXIF stripping
    raise NotImplementedError("strip_exif not yet implemented")


def auto_rotate_from_exif(image: Image.Image) -> Image.Image:
    """Apply EXIF orientation tag to correctly orient the image."""
    # TODO: Implement EXIF auto-rotation
    raise NotImplementedError("auto_rotate_from_exif not yet implemented")
