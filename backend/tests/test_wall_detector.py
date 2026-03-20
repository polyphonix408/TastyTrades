"""
Integration tests for wall detection service (TEST-001).

SAM2 requires model weights and GPU/CPU inference, so we mock
`_run_sam2_local` to return synthetic masks and test the downstream
discrimination logic (_filter_wall_masks + _label_walls).
"""
import numpy as np
import pytest
from unittest.mock import patch

from app.services.wall_detector import detect_walls, _filter_wall_masks, _label_walls


# ─── helpers ─────────────────────────────────────────────────────────────────

def _make_mask(h: int, w: int, row_start: int, row_end: int, col_start: int, col_end: int) -> dict:
    """
    Create a synthetic SAM2 mask dict with a rectangular region set to True.
    """
    seg = np.zeros((h, w), dtype=bool)
    seg[row_start:row_end, col_start:col_end] = True
    return {
        "segmentation": seg,
        "area": int(seg.sum()),
        "predicted_iou": 0.90,
        "stability_score": 0.92,
    }


def _make_image(h: int = 600, w: int = 800) -> np.ndarray:
    return np.full((h, w, 3), 180, dtype=np.uint8)


# ─── _filter_wall_masks tests ─────────────────────────────────────────────────

class TestFilterWallMasks:
    """Tests for the heuristic filter that removes floors, ceilings, furniture."""

    def test_large_central_mask_passes(self):
        """A large mask in the central vertical region should be kept as a wall candidate."""
        h, w = 600, 800
        # Central wall region: top 10%–80% height, nearly full width
        mask = _make_mask(h, w, row_start=60, row_end=480, col_start=50, col_end=750)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 1

    def test_tiny_mask_rejected(self):
        """A mask covering < 5% of image area should be filtered out."""
        h, w = 600, 800
        # Very small region (20×20 = 400 px, image = 480 000 px → 0.08%)
        mask = _make_mask(h, w, row_start=200, row_end=220, col_start=300, col_end=320)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 0

    def test_floor_mask_rejected(self):
        """A mask that is primarily in the bottom 15% should be rejected (floor)."""
        h, w = 600, 800
        # Bottom strip: rows 520–600 (bottom ~13%)
        mask = _make_mask(h, w, row_start=520, row_end=600, col_start=0, col_end=800)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 0

    def test_ceiling_mask_rejected(self):
        """A mask primarily in the top 10% should be rejected (ceiling)."""
        h, w = 600, 800
        # Top 8% of image
        mask = _make_mask(h, w, row_start=0, row_end=48, col_start=0, col_end=800)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 0

    def test_very_horizontal_mask_rejected(self):
        """A mask whose bounding box height < width * 0.4 should be rejected (floor/ceiling)."""
        h, w = 600, 800
        # Wide and very short: 20px tall, 800px wide → aspect ratio 20/800 = 0.025 < 0.4
        mask = _make_mask(h, w, row_start=290, row_end=310, col_start=0, col_end=800)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 0

    def test_insufficient_vertical_extent_rejected(self):
        """A mask spanning < 30% of image height should be filtered out."""
        h, w = 600, 800
        # Covers only 15% of height (90px / 600px = 15%)
        mask = _make_mask(h, w, row_start=100, row_end=190, col_start=0, col_end=700)
        result = _filter_wall_masks([mask], (h, w))
        assert len(result) == 0

    def test_multiple_masks_filtered_correctly(self):
        """Mixed batch: wall mask kept, floor mask discarded."""
        h, w = 600, 800
        wall = _make_mask(h, w, row_start=60, row_end=480, col_start=50, col_end=750)
        floor = _make_mask(h, w, row_start=520, row_end=600, col_start=0, col_end=800)
        result = _filter_wall_masks([wall, floor], (h, w))
        assert len(result) == 1


# ─── _label_walls tests ───────────────────────────────────────────────────────

class TestLabelWalls:
    """Tests for the left/center/right labeling logic."""

    def _make_wall_dict(self, h: int, w: int, col_start: int, col_end: int) -> dict:
        seg = np.zeros((h, w), dtype=bool)
        seg[60:480, col_start:col_end] = True
        return {
            "segmentation": seg,
            "predicted_iou": 0.9,
            "stability_score": 0.9,
        }

    def test_single_wall_labeled_center(self):
        """One wall should be labeled 'Center Wall'."""
        h, w = 600, 800
        walls = [self._make_wall_dict(h, w, 100, 700)]
        result = _label_walls(walls, w)
        assert len(result) == 1
        assert result[0].label == "Center Wall"

    def test_two_walls_labeled_left_right(self):
        """Two walls should be labeled 'Left Wall' and 'Right Wall'."""
        h, w = 600, 800
        walls = [
            self._make_wall_dict(h, w, 0, 380),   # left-dominant
            self._make_wall_dict(h, w, 420, 800),  # right-dominant
        ]
        result = _label_walls(walls, w)
        labels = {r.label for r in result}
        assert labels == {"Left Wall", "Right Wall"}

    def test_three_walls_labeled_left_center_right(self):
        """Three walls should be labeled Left, Center, Right in x order."""
        h, w = 600, 800
        walls = [
            self._make_wall_dict(h, w, 0, 200),
            self._make_wall_dict(h, w, 300, 500),
            self._make_wall_dict(h, w, 600, 800),
        ]
        result = _label_walls(walls, w)
        labels = [r.label for r in result]
        assert labels == ["Left Wall", "Center Wall", "Right Wall"]

    def test_four_walls_extra_labeled_wall_n(self):
        """4+ walls: first three get Left/Center/Right, extras get 'Wall N'."""
        h, w = 600, 1200
        walls = [
            self._make_wall_dict(h, w, 0, 250),
            self._make_wall_dict(h, w, 300, 550),
            self._make_wall_dict(h, w, 600, 850),
            self._make_wall_dict(h, w, 900, 1200),
        ]
        result = _label_walls(walls, w)
        assert result[0].label == "Left Wall"
        assert result[1].label == "Center Wall"
        assert result[2].label == "Right Wall"
        assert result[3].label == "Wall 4"

    def test_empty_walls_returns_empty(self):
        """No walls in → no walls out."""
        result = _label_walls([], 800)
        assert result == []

    def test_wall_ids_are_unique(self):
        """Each wall should have a unique id."""
        h, w = 600, 800
        walls = [
            self._make_wall_dict(h, w, 0, 380),
            self._make_wall_dict(h, w, 420, 800),
        ]
        result = _label_walls(walls, w)
        ids = [r.id for r in result]
        assert len(ids) == len(set(ids))

    def test_confidence_is_between_0_and_1(self):
        """Confidence scores should be in [0, 1]."""
        h, w = 600, 800
        walls = [self._make_wall_dict(h, w, 100, 700)]
        result = _label_walls(walls, w)
        assert 0.0 <= result[0].confidence <= 1.0


# ─── detect_walls with mocked SAM2 ───────────────────────────────────────────

class TestDetectWallsMocked:
    """
    Test detect_walls() end-to-end by mocking _run_sam2_local to avoid loading model weights.
    """

    def _synthetic_masks(self, h: int = 600, w: int = 800) -> list[dict]:
        """Two synthetic wall masks: left half and right half."""
        left = np.zeros((h, w), dtype=bool)
        left[60:480, 0:380] = True
        right = np.zeros((h, w), dtype=bool)
        right[60:480, 420:800] = True
        return [
            {"segmentation": left, "area": int(left.sum()), "predicted_iou": 0.91, "stability_score": 0.93},
            {"segmentation": right, "area": int(right.sum()), "predicted_iou": 0.89, "stability_score": 0.91},
        ]

    @patch("app.services.wall_detector._run_sam2_local")
    def test_detect_walls_returns_two_walls(self, mock_sam2):
        """With two synthetic masks, detect_walls should return two wall objects."""
        h, w = 600, 800
        mock_sam2.return_value = self._synthetic_masks(h, w)
        image = np.full((h, w, 3), 180, dtype=np.uint8)
        walls = detect_walls(image, inference_mode="local")
        assert len(walls) == 2

    @patch("app.services.wall_detector._run_sam2_local")
    def test_detect_walls_masks_are_boolean(self, mock_sam2):
        """Returned masks should be boolean numpy arrays."""
        h, w = 600, 800
        mock_sam2.return_value = self._synthetic_masks(h, w)
        image = np.full((h, w, 3), 180, dtype=np.uint8)
        walls = detect_walls(image, inference_mode="local")
        for wall in walls:
            assert wall.mask.dtype == bool

    @patch("app.services.wall_detector._run_sam2_local")
    def test_detect_walls_no_floor_in_output(self, mock_sam2):
        """Floor mask injected into SAM2 output should be filtered out."""
        h, w = 600, 800
        masks = self._synthetic_masks(h, w)
        # Add a floor mask (bottom 10% of image)
        floor = np.zeros((h, w), dtype=bool)
        floor[540:600, :] = True
        masks.append({"segmentation": floor, "area": int(floor.sum()),
                       "predicted_iou": 0.88, "stability_score": 0.90})
        mock_sam2.return_value = masks

        image = np.full((h, w, 3), 180, dtype=np.uint8)
        walls = detect_walls(image, inference_mode="local")

        # None of the returned walls should have its centroid primarily in the bottom 15%
        for wall in walls:
            ys = np.argwhere(wall.mask)[:, 0]
            centroid_y = ys.mean()
            assert centroid_y < h * 0.90, f"Wall centroid at {centroid_y} looks like floor"

    @patch("app.services.wall_detector._run_sam2_local")
    def test_detect_walls_empty_when_no_valid_masks(self, mock_sam2):
        """If SAM2 returns only tiny/floor masks, detect_walls should return []."""
        h, w = 600, 800
        # Only a tiny mask
        tiny = np.zeros((h, w), dtype=bool)
        tiny[200:210, 300:310] = True
        mock_sam2.return_value = [
            {"segmentation": tiny, "area": int(tiny.sum()), "predicted_iou": 0.7, "stability_score": 0.8}
        ]
        image = np.full((h, w, 3), 180, dtype=np.uint8)
        walls = detect_walls(image, inference_mode="local")
        assert walls == []
