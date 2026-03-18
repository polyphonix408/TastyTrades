"""
Pattern metadata schema.

Handles REPEAT-004: Pattern metadata system.
Defines the JSON schema for wallpaper pattern repeat information.
"""
from typing import Literal
from pydantic import BaseModel, Field


RepeatType = Literal["straight", "half-drop", "free-match", "mural"]


class PatternMetadata(BaseModel):
    """
    Metadata describing how a wallpaper pattern tiles.

    This schema is used by both the frontend catalog and the backend
    tiling engine to correctly generate seamless textures.
    """
    repeat_type: RepeatType = Field(
        default="straight",
        description="Tiling mode: straight, half-drop, free-match, or mural",
    )
    repeat_width: float = Field(
        default=21.0,
        gt=0,
        description="Width of one pattern repeat in inches",
    )
    repeat_height: float = Field(
        default=21.0,
        gt=0,
        description="Height of one pattern repeat in inches",
    )
    roll_width: float = Field(
        default=20.5,
        gt=0,
        description="Roll width in inches (standard: 20.5 or 27)",
    )
