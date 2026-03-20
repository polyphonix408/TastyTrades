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
from PIL import Image, ImageOps
import numpy as np


ALLOWED_FORMATS = {"JPEG", "PNG", "HEIF", "HEIC", "WEBP"}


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
    # 1. Validate file size
    size_mb = len(image_bytes) / (1024 * 1024)
    if size_mb > max_file_size_mb:
        raise ImageValidationError(
            f"File too large: {size_mb:.1f} MB (max {max_file_size_mb} MB)"
        )

    # 2. Open with Pillow and validate format
    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.verify()  # Verify it's not corrupt
    except Exception as e:
        raise ImageValidationError(f"Cannot open image: {e}")

    # Re-open after verify() (verify() closes the file handle)
    try:
        image = Image.open(io.BytesIO(image_bytes))
    except Exception as e:
        raise ImageValidationError(f"Cannot re-open image: {e}")

    fmt = (image.format or "").upper()
    if fmt and fmt not in ALLOWED_FORMATS:
        raise ImageValidationError(
            f"Unsupported format: {fmt}. Accepted: JPEG, PNG, HEIC, WebP"
        )

    # 3. Validate minimum dimensions
    w, h = image.size
    if min(w, h) < 480:
        raise ImageValidationError(
            f"Image too small: {w}×{h} px (minimum 480px on shortest edge)"
        )

    # 4. Auto-rotate based on EXIF orientation
    image = auto_rotate_from_exif(image)

    # 5. Resize to max_dimension on longest edge
    w, h = image.size
    if max(w, h) > max_dimension:
        if w >= h:
            new_w = max_dimension
            new_h = max(1, int(round(h * max_dimension / w)))
        else:
            new_h = max_dimension
            new_w = max(1, int(round(w * max_dimension / h)))
        image = image.resize((new_w, new_h), Image.LANCZOS)

    # 6. Strip EXIF data for privacy
    image = strip_exif(image)

    # 7. Convert to RGB numpy array
    if image.mode != "RGB":
        image = image.convert("RGB")

    return np.array(image, dtype=np.uint8)


def strip_exif(image: Image.Image) -> Image.Image:
    """
    Return a copy of the image with all EXIF/metadata stripped.
    Required for user privacy (SEC-001).
    """
    # Convert through numpy to drop all metadata (no EXIF, ICC profile, etc.)
    return Image.fromarray(np.array(image))


def auto_rotate_from_exif(image: Image.Image) -> Image.Image:
    """Apply EXIF orientation tag to correctly orient the image."""
    try:
        return ImageOps.exif_transpose(image)
    except Exception:
        return image
