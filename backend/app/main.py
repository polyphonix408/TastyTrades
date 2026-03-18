from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import get_settings
from app.routers import segment, composite, depth

settings = get_settings()

app = FastAPI(
    title="PatternMockup CV Backend",
    description="Computer vision pipeline for wallpaper room visualization",
    version="0.1.0",
)

# CORS — allow Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(segment.router, prefix="/api")
app.include_router(composite.router, prefix="/api")
app.include_router(depth.router, prefix="/api")


@app.get("/health")
async def health_check():
    """Health check endpoint for readiness probes and init.sh startup checks."""
    return {
        "status": "ok",
        "inference_mode": settings.inference_mode,
        "model_size": settings.model_size,
    }
