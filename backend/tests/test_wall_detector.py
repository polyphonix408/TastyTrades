"""
Integration tests for wall detection service.

TEST-001: CV pipeline integration tests — wall detection portion.
Tests SAM 2 inference + multi-wall discrimination.
"""
import pytest
import numpy as np
from pathlib import Path

# TODO: Import detect_walls once implemented
# from app.services.wall_detector import detect_walls, DetectedWall

FIXTURES_DIR = Path(__file__).parent / "fixtures"


@pytest.mark.skip(reason="Not yet implemented — implement CORE-001 first")
def test_detect_walls_single_wall():
    """Single wall room should return exactly one wall mask."""
    # TODO: Load fixture image, run detect_walls, verify 1 wall detected
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-001 first")
def test_detect_walls_multiple_walls():
    """Corner-view room with 2+ walls should return separate masks per wall."""
    # TODO: Load fixture, verify 2-3 walls detected as separate masks
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-002 first")
def test_wall_labels():
    """Walls should be labeled Left/Center/Right based on position."""
    # TODO: Verify left wall has label "Left Wall", etc.
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-001 first")
def test_no_floor_in_walls():
    """Floor should NOT appear in wall mask outputs."""
    # TODO: Verify no mask primarily covers the bottom third of the image
    pass


@pytest.mark.skip(reason="Not yet implemented — implement CORE-001 first")
def test_no_ceiling_in_walls():
    """Ceiling should NOT appear in wall mask outputs."""
    # TODO: Verify no mask primarily covers the top 10% of the image
    pass
