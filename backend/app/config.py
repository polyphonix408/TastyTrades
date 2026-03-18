from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    # Inference mode: "local" (PyTorch MPS/CUDA) or "api" (HF Inference Endpoints)
    inference_mode: str = "local"

    # Model size: "small" (dev, fast) or "large" (production quality)
    model_size: str = "small"

    # Hugging Face token — required for model downloads and API mode
    hf_token: str = ""

    # HF Inference Endpoint URLs (only used when inference_mode="api")
    hf_inference_endpoint_sam2: str = ""
    hf_inference_endpoint_depth: str = ""

    # Model identifiers
    @property
    def sam2_model_id(self) -> str:
        """SAM 2 model ID based on MODEL_SIZE."""
        if self.model_size == "large":
            return "facebook/sam2-hiera-large"
        return "facebook/sam2-hiera-small"

    @property
    def depth_model_id(self) -> str:
        """DepthAnything V2 model ID based on MODEL_SIZE."""
        if self.model_size == "large":
            return "depth-anything/Depth-Anything-V2-Large-hf"
        return "depth-anything/Depth-Anything-V2-Small-hf"

    # Server settings
    cors_origins: list[str] = ["http://localhost:3000", "http://127.0.0.1:3000"]
    max_upload_size_mb: int = 30
    max_image_dimension: int = 2048

    # Cache TTL (seconds)
    cache_ttl_seconds: int = 86400  # 24 hours

    # Rate limiting
    rate_limit_segmentations_per_hour: int = 20
    rate_limit_composites_per_hour: int = 100

    class Config:
        env_file = ".env.local"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
