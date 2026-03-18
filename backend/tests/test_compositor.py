"""
Tests for the composite rendering service.

Covers CORE-005, CORE-006, CORE-007.
"""
import pytest
import numpy as np

# TODO: Import once implemented
# from app.services.compositor import render_composite, warp_texture, extract_shading_layer


@pytest.mark.skip(reason="Not yet implemented — implement CORE-005 first")
def test_warp_texture_output_size():
    """Warped texture should match the specified output dimensions."""
    # TODO: Warp a texture, verify output shape
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-006 first")
def test_shading_layer_preserves_luminance():
    """Extracted shading layer should have mean near 1.0 for flat walls."""
    # TODO: Extract shading from a uniformly lit wall region, verify mean ≈ 1.0
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-007 first")
def test_occlusion_hides_furniture():
    """Furniture in front of wall should not have wallpaper composited on it."""
    # TODO: Composite onto a wall with a foreground object, verify the object region
    # shows original image content, not wallpaper
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-005 first")
def test_composite_output_matches_input_size():
    """Composited image should have the same dimensions as the input photo."""
    # TODO: Run render_composite, verify output shape matches original_image shape
    pass
