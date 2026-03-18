#!/usr/bin/env bash
# PatternMockup — Dev Environment Startup Script
#
# Usage: bash init.sh
# Idempotent — safe to run multiple times.
# Starts: FastAPI backend (port 8000) + Next.js frontend (port 3000)
#
# PID files are written to ./pids/ for cleanup.
# To stop servers: kill $(cat pids/backend.pid) $(cat pids/frontend.pid)

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Load .env.local if it exists
if [ -f ".env.local" ]; then
  # Export vars without sourcing (handles comments and blank lines)
  set -a
  # shellcheck disable=SC1091
  source <(grep -v '^#' .env.local | grep -v '^$')
  set +a
fi

INFERENCE_MODE="${INFERENCE_MODE:-local}"
MODEL_SIZE="${MODEL_SIZE:-small}"
HF_TOKEN="${HF_TOKEN:-}"

echo "================================================"
echo "  PatternMockup — Dev Environment Setup"
echo "  INFERENCE_MODE=$INFERENCE_MODE | MODEL_SIZE=$MODEL_SIZE"
echo "================================================"
echo ""

# Create pids directory
mkdir -p pids

# -----------------------------------------------
# STEP 1: Frontend dependencies
# -----------------------------------------------
echo "▶ [1/5] Checking frontend dependencies..."
if [ ! -d "frontend/node_modules" ]; then
  echo "  Installing frontend npm packages..."
  cd frontend && npm install && cd ..
else
  echo "  node_modules already present — skipping npm install"
fi

# -----------------------------------------------
# STEP 2: Backend dependencies
# -----------------------------------------------
echo ""
echo "▶ [2/5] Checking backend dependencies..."
if ! python -c "import fastapi" 2>/dev/null; then
  echo "  Installing backend Python packages..."
  pip install -r backend/requirements.txt
else
  echo "  Backend packages already installed — skipping pip install"
fi

# -----------------------------------------------
# STEP 3: Download model weights (local mode only)
# -----------------------------------------------
echo ""
echo "▶ [3/5] Checking model weights (INFERENCE_MODE=$INFERENCE_MODE)..."
if [ "$INFERENCE_MODE" = "local" ]; then
  SAM2_CACHE="$HOME/.cache/huggingface/hub/models--facebook--sam2-hiera-small"
  DEPTH_CACHE="$HOME/.cache/huggingface/hub/models--depth-anything--Depth-Anything-V2-Small-hf"

  if [ "$MODEL_SIZE" = "large" ]; then
    SAM2_MODEL="facebook/sam2-hiera-large"
    DEPTH_MODEL="depth-anything/Depth-Anything-V2-Large-hf"
    SAM2_CACHE="$HOME/.cache/huggingface/hub/models--facebook--sam2-hiera-large"
    DEPTH_CACHE="$HOME/.cache/huggingface/hub/models--depth-anything--Depth-Anything-V2-Large-hf"
  else
    SAM2_MODEL="facebook/sam2-hiera-small"
    DEPTH_MODEL="depth-anything/Depth-Anything-V2-Small-hf"
  fi

  if [ -d "$SAM2_CACHE" ]; then
    echo "  SAM 2 weights already cached at $SAM2_CACHE"
  else
    echo "  Downloading SAM 2 weights: $SAM2_MODEL ..."
    if [ -z "$HF_TOKEN" ]; then
      echo "  WARNING: HF_TOKEN not set. Download may fail for gated models."
    fi
    python -c "
from huggingface_hub import snapshot_download
import os
token = os.environ.get('HF_TOKEN') or None
snapshot_download('$SAM2_MODEL', token=token)
print('  SAM 2 downloaded.')
"
  fi

  if [ -d "$DEPTH_CACHE" ]; then
    echo "  DepthAnything V2 weights already cached at $DEPTH_CACHE"
  else
    echo "  Downloading DepthAnything V2 weights: $DEPTH_MODEL ..."
    python -c "
from huggingface_hub import snapshot_download
import os
token = os.environ.get('HF_TOKEN') or None
snapshot_download('$DEPTH_MODEL', token=token)
print('  DepthAnything V2 downloaded.')
"
  fi
else
  echo "  INFERENCE_MODE=api — skipping local model download"
fi

# -----------------------------------------------
# STEP 4: Start FastAPI backend
# -----------------------------------------------
echo ""
echo "▶ [4/5] Starting FastAPI backend on port 8000..."

# Kill existing backend if running
if [ -f "pids/backend.pid" ]; then
  OLD_PID=$(cat pids/backend.pid)
  if kill -0 "$OLD_PID" 2>/dev/null; then
    echo "  Stopping existing backend (PID $OLD_PID)..."
    kill "$OLD_PID" 2>/dev/null || true
    sleep 1
  fi
fi

cd backend
uvicorn app.main:app --reload --port 8000 --host 0.0.0.0 > ../logs/backend.log 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > ../pids/backend.pid
cd ..
echo "  Backend started (PID $BACKEND_PID)"

# -----------------------------------------------
# STEP 5: Start Next.js frontend
# -----------------------------------------------
echo ""
echo "▶ [5/5] Starting Next.js frontend on port 3000..."

# Kill existing frontend if running
if [ -f "pids/frontend.pid" ]; then
  OLD_PID=$(cat pids/frontend.pid)
  if kill -0 "$OLD_PID" 2>/dev/null; then
    echo "  Stopping existing frontend (PID $OLD_PID)..."
    kill "$OLD_PID" 2>/dev/null || true
    sleep 1
  fi
fi

mkdir -p logs

cd frontend
npm run dev > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > ../pids/frontend.pid
cd ..
echo "  Frontend started (PID $FRONTEND_PID)"

# -----------------------------------------------
# HEALTH CHECKS
# -----------------------------------------------
echo ""
echo "▶ Waiting for servers to be ready..."

# Wait for backend
BACKEND_READY=false
for i in $(seq 1 30); do
  if curl -sf http://localhost:8000/health > /dev/null 2>&1; then
    BACKEND_READY=true
    echo "  ✓ Backend is healthy (${i}s)"
    break
  fi
  sleep 1
done

if [ "$BACKEND_READY" = false ]; then
  echo "  ✗ Backend did not become healthy within 30s"
  echo "  Check logs/backend.log for errors"
fi

# Wait for frontend
FRONTEND_READY=false
for i in $(seq 1 60); do
  if curl -sf http://localhost:3000 > /dev/null 2>&1; then
    FRONTEND_READY=true
    echo "  ✓ Frontend is healthy (${i}s)"
    break
  fi
  sleep 1
done

if [ "$FRONTEND_READY" = false ]; then
  echo "  ✗ Frontend did not become healthy within 60s"
  echo "  Check logs/frontend.log for errors"
fi

# -----------------------------------------------
# FINAL STATUS
# -----------------------------------------------
echo ""
echo "================================================"
if [ "$BACKEND_READY" = true ] && [ "$FRONTEND_READY" = true ]; then
  echo "  PatternMockup dev environment ready."
  echo "  Frontend: http://localhost:3000"
  echo "  Backend:  http://localhost:8000"
  echo "  API docs: http://localhost:8000/docs"
else
  echo "  WARNING: Some servers may not be ready."
  echo "  Check logs/ directory for details."
fi
echo ""
echo "  To stop servers:"
echo "    kill \$(cat pids/backend.pid) \$(cat pids/frontend.pid)"
echo "================================================"
