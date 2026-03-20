from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from app.config import get_settings
from app.routers import segment, composite, depth

settings = get_settings()

# PIPE-007: Rate limiter — keyed by client IP address
limiter = Limiter(key_func=get_remote_address, default_limits=[])

app = FastAPI(
    title="PatternMockup CV Backend",
    description="Computer vision pipeline for wallpaper room visualization",
    version="0.1.0",
)

# Attach the limiter and its 429 handler to the app
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS — allow Next.js frontend (SEC-003).
# HTTPS termination is handled at the reverse-proxy layer (nginx / Caddy / Cloudflare)
# in production. In local development, plain HTTP on localhost is sufficient.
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
