"""
Result cache for the segmentation pipeline (PIPE-005).

Caches SAM2 segmentation results (wall masks + homography) keyed by an MD5
hash of the raw image bytes so that re-uploading the same image skips SAM2
inference entirely.

Uses cachetools.LRUCache with maxsize=50 — the 50 most-recently used images
are retained; older ones are evicted automatically.  No TTL is enforced (LRU
eviction alone is sufficient for typical usage patterns).
"""
from __future__ import annotations

import hashlib
from typing import Any

from cachetools import LRUCache

# Module-level shared cache — lives for the process lifetime.
_segmentation_cache: LRUCache = LRUCache(maxsize=50)


def image_cache_key(image_bytes: bytes) -> str:
    """Return the MD5 hex digest of raw image bytes."""
    return hashlib.md5(image_bytes).hexdigest()


def get_cached_segmentation(key: str) -> Any | None:
    """Return cached segmentation result or None on miss."""
    return _segmentation_cache.get(key)


def set_cached_segmentation(key: str, value: Any) -> None:
    """Store a segmentation result in the cache."""
    _segmentation_cache[key] = value


def cache_size() -> int:
    """Return current number of entries in the cache."""
    return len(_segmentation_cache)
