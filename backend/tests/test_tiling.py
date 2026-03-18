"""
Tests for the pattern tiling engine.

Covers REPEAT-001, REPEAT-002, REPEAT-003, REPEAT-005.
"""
import pytest
import numpy as np

# TODO: Import once implemented
# from app.services.tiling import generate_tiled_texture, tile_straight, tile_half_drop


@pytest.mark.skip(reason="Not yet implemented — implement CORE-004 first")
def test_straight_match_no_seams():
    """Straight-match tiling should produce no visible seams."""
    # TODO: Generate tiled texture, check pixel continuity at tile boundaries
    pass


@pytest.mark.skip(reason="Not yet implemented — implement REPEAT-002 first")
def test_half_drop_offset():
    """Half-drop tiling should offset every other column by half the tile height."""
    # TODO: Verify the diagonal alignment characteristic of half-drop repeats
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-004 first")
def test_tiling_output_dimensions():
    """Tiled texture should match requested canvas dimensions."""
    # TODO: Request 800x600 canvas, verify output shape is (600, 800, 3)
    pass


@pytest.mark.skip(reason="Not yet implemented — implement REPEAT-005 first")
def test_mural_covers_entire_wall():
    """Mural mode should scale to cover the entire canvas."""
    # TODO: Verify mural image covers (wall_height, wall_width) exactly
    pass
