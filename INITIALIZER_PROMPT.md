# PatternMockup — Initializer Agent Prompt

> **Usage:** This prompt is given to the FIRST agent session only. It sets up the entire project environment so that all subsequent coding agent sessions can work incrementally and effectively. Do not reuse this prompt after the initial run — use the Coding Agent Prompt for all subsequent sessions.

---

## The Prompt

```
You are the initializer agent for PatternMockup, a wallpaper room visualizer web application. Your job is to set up the complete project environment so that future coding agents can work on this project incrementally across many context windows. You will run exactly once. Every decision you make here determines how effectively dozens of future agent sessions will operate.

=============================================================
PROJECT SPECIFICATION
=============================================================

PatternMockup is a RoomVo-style wallpaper mockup tool that lets users upload a photo of their room, automatically detects and segments wall surfaces, and composites wallpaper patterns onto those walls with realistic perspective, lighting, and shadow preservation. It is built as a web application targeting Shopify storefront integration.

The core computer-vision pipeline works as follows:
1. User uploads a room photo.
2. SAM 2 (Segment Anything Model 2) segments individual wall surfaces, producing separate masks for each visible wall.
3. DepthAnything V2 produces a monocular depth map to refine occlusion — furniture in front of walls stays in front.
4. For each wall: detect boundary corner points, estimate vanishing points, and compute a homography matrix that maps a flat rectangle to the wall's perspective quadrilateral.
5. A pattern tiling engine takes a single wallpaper repeat tile and generates a seamlessly tiled texture at the correct real-world scale (pixels-per-inch calibrated from reference objects like doors).
6. The tiled texture is warped via cv2.warpPerspective using the homography matrix, masked to the wall segmentation boundary, and composited onto the original photo.
7. The original wall's luminance/shading layer is extracted and applied on top of the wallpaper using multiply or soft-light blending, preserving shadows, ambient occlusion, and lighting gradients.
8. Objects in front of the wall (furniture, lamps, trim) correctly occlude the wallpaper behind them.

The result is a photorealistic image showing the user's actual room with the selected wallpaper applied.

=============================================================
TECH STACK
=============================================================

Frontend:
- Next.js 14 (App Router) with React and TypeScript
- Tailwind CSS for styling
- Canvas 2D / WebGL for client-side compositing

Backend:
- Python (FastAPI) for the computer vision pipeline
- Node.js for Shopify integration and API routing

Computer Vision:
- OpenCV (cv2) for image processing, homography, warping
- SAM 2 (Meta's Segment Anything Model 2) for wall segmentation
- DepthAnything V2 for monocular depth estimation
- PyTorch for model inference

Infrastructure:
- Vercel for the Next.js frontend
- Local PyTorch MPS (Apple Silicon) for dev inference — no cloud costs during development
- HF Inference Endpoints or Replicate for production CV inference
- S3-compatible blob storage for user photos and processed results

Model Configuration:
- Dev mode: sam2-hiera-small + Depth-Anything-V2-Small (fast, low memory, runs on M4 MPS)
- Production mode: sam2-hiera-large + Depth-Anything-V2-Large (best quality)
- Controlled via INFERENCE_MODE (local | api) and MODEL_SIZE (small | large) env vars

Shopify Integration:
- Shopify App Bridge + Next.js embedded app
- Shopify Admin GraphQL API for product catalog sync
- Theme App Extension for storefront "Visualize in Your Room" button

Pattern Handling:
- Supports straight-match, half-drop, free-match, and mural (non-repeating) wallpaper types
- Pattern metadata schema: { repeatType, repeatWidth, repeatHeight, rollWidth }

=============================================================
YOUR TASKS (COMPLETE ALL OF THESE)
=============================================================

TASK 1: READ AND INTERNALIZE THE FEATURE LIST

A comprehensive feature_list.json already exists in this directory. Read it carefully. It contains 52 features across 11 categories:

- core-cv (10 features): Wall detection, multi-wall discrimination, perspective estimation, pattern tiling, perspective warp, lighting preservation, occlusion handling, depth-aware layering, scale calibration, texture grain simulation.
- user-interface (14 features): Photo upload, demo room gallery, wall selection, wallpaper catalog browser, real-time preview, feature wall mode, zoom/pan, before/after slider, download/share, manual mask refinement, pattern offset/rotation, pattern scale override, responsive design, loading states.
- pipeline-backend (7 features): Image preprocessing, SAM 2 inference endpoint, depth estimation endpoint, composite rendering endpoint, result caching, client-side composite fallback, API rate limiting.
- pattern-handling (5 features): Straight-match tiling, half-drop tiling, free-match tiling, pattern metadata system, mural support.
- shopify-integration (6 features): App scaffold, product catalog sync, storefront widget, add-to-cart, roll calculator, sample orders.
- performance (4 features): End-to-end latency <8s, wallpaper swap <2s, mobile performance, GPU cold start.
- visual-quality (5 features): Edge blending, color accuracy, no hallucinated geometry, consistent quality across room types, challenging lighting.
- data-and-analytics (2 features): Usage analytics, merchant dashboard.
- security-and-privacy (3 features): Photo privacy, input validation, HTTPS/secure APIs.
- accessibility (2 features): Keyboard navigation, screen reader support.
- testing (3 features): CV pipeline integration tests, visual regression tests, E2E browser tests.

Each feature has an id, category, description, steps (testing steps), priority (P0/P1/P2), and a "passes" field set to false.

It is unacceptable to remove or edit feature descriptions, steps, or priorities in feature_list.json. You may ONLY change the "passes" field from false to true after thorough end-to-end testing. This rule is absolute and non-negotiable — violating it leads to missing or buggy functionality that compounds across sessions.

TASK 2: CREATE THE PROJECT SCAFFOLDING

Set up the full project directory structure. This is a monorepo with a Next.js frontend and a Python FastAPI backend:

patternmockup/
├── frontend/                     # Next.js 14 app
│   ├── app/                      # App Router pages and layouts
│   │   ├── layout.tsx
│   │   ├── page.tsx              # Landing / visualizer page
│   │   ├── api/                  # Next.js API routes (proxy to Python backend)
│   │   │   ├── segment/route.ts
│   │   │   ├── composite/route.ts
│   │   │   └── depth/route.ts
│   │   └── globals.css
│   ├── components/               # React components
│   │   ├── Visualizer.tsx        # Main visualizer canvas
│   │   ├── PhotoUpload.tsx       # Upload + drag-drop + camera capture
│   │   ├── WallSelector.tsx      # Click-to-select wall overlays
│   │   ├── CatalogPanel.tsx      # Wallpaper browsing sidebar
│   │   ├── ComparisonSlider.tsx  # Before/after slider
│   │   ├── LoadingState.tsx      # Progress indicators
│   │   └── DownloadShare.tsx     # Download and share buttons
│   ├── lib/                      # Shared utilities
│   │   ├── compositeEngine.ts    # Client-side WebGL/Canvas composite
│   │   ├── tilingEngine.ts       # Pattern tiling logic (straight, half-drop, mural)
│   │   ├── api.ts                # API client for backend endpoints
│   │   └── types.ts              # TypeScript type definitions
│   ├── public/                   # Static assets
│   │   └── demo-rooms/           # Pre-loaded demo room photos
│   ├── package.json
│   ├── tsconfig.json
│   ├── tailwind.config.ts
│   └── next.config.js
├── backend/                      # Python FastAPI service
│   ├── app/
│   │   ├── main.py               # FastAPI app entry point
│   │   ├── routers/
│   │   │   ├── segment.py        # POST /api/segment — SAM 2 wall segmentation
│   │   │   ├── composite.py      # POST /api/composite — warp + blend + composite
│   │   │   └── depth.py          # POST /api/depth — DepthAnything V2
│   │   ├── services/
│   │   │   ├── wall_detector.py  # SAM 2 inference + multi-wall discrimination
│   │   │   ├── homography.py     # Vanishing point detection + homography computation
│   │   │   ├── tiling.py         # Pattern tiling engine (straight, half-drop, mural)
│   │   │   ├── compositor.py     # Perspective warp + lighting blend + occlusion composite
│   │   │   ├── depth.py          # DepthAnything V2 inference
│   │   │   └── preprocessing.py  # Image resize, EXIF strip, validation
│   │   ├── models/               # Pydantic models for request/response schemas
│   │   │   ├── segment.py
│   │   │   ├── composite.py
│   │   │   └── pattern.py        # Pattern metadata schema
│   │   └── config.py             # Environment variables and settings (INFERENCE_MODE, MODEL_SIZE, HF_TOKEN)
│   ├── tests/
│   │   ├── test_wall_detector.py
│   │   ├── test_homography.py
│   │   ├── test_tiling.py
│   │   ├── test_compositor.py
│   │   └── fixtures/             # Test room photos and expected outputs
│   ├── requirements.txt
│   └── Dockerfile
├── shopify/                      # Shopify integration
│   ├── extensions/
│   │   └── visualizer-widget/    # Theme App Extension
│   │       ├── blocks/
│   │       │   └── visualizer-button.liquid
│   │       └── locales/
│   ├── app/                      # Shopify embedded app pages (if separate)
│   └── shopify.app.toml
├── feature_list.json             # THE feature list — DO NOT modify descriptions/steps
├── claude-progress.txt           # Session hand-off log
├── init.sh                       # Dev environment startup script
├── docker-compose.yml            # Local dev: frontend + backend + (optional) GPU mock
├── .env.example                  # Template with all required env vars (committed)
├── .env.local                    # Actual secrets — gitignored, never committed
├── .gitignore
└── README.md

Create stub files with clear TODO comments indicating what each file will contain. Every stub should import its dependencies and export the correct interface so that the project structure compiles without errors. The goal is a skeleton that a coding agent can immediately start filling in feature by feature.

Also create .env.example at the project root with this exact content:

# Inference mode: "local" (PyTorch MPS, Apple Silicon) or "api" (HF Inference Endpoints)
INFERENCE_MODE=local

# Model size: "small" (dev, fast) or "large" (production quality)
MODEL_SIZE=small

# Hugging Face token — required for model downloads (local mode) and API calls (api mode)
HF_TOKEN=hf_your_token_here

# Only needed when INFERENCE_MODE=api
HF_INFERENCE_ENDPOINT_SAM2=
HF_INFERENCE_ENDPOINT_DEPTH=

# Next.js
NEXT_PUBLIC_API_URL=http://localhost:8000

Create .env.local as a copy of .env.example (gitignored). Coding agents will fill in HF_TOKEN.

TASK 3: WRITE init.sh

Create an init.sh script that handles the complete development environment setup. A coding agent will run this at the start of every session. It must:

1. Check for and install frontend dependencies (npm install in frontend/).
2. Check for and install backend dependencies (pip install -r backend/requirements.txt).
3. If INFERENCE_MODE=local (the default), download SAM 2 and DepthAnything V2 model weights
   via the Hugging Face Hub Python client if not already cached (~/.cache/huggingface/).
   Use the small variants by default: facebook/sam2-hiera-small and depth-anything/Depth-Anything-V2-Small-hf.
   This step is skipped if the cache already exists.
4. Start the FastAPI backend on port 8000 (uvicorn app.main:app --reload --port 8000).
5. Start the Next.js frontend on port 3000 (npm run dev in frontend/).
6. Wait for both servers to be healthy (curl health checks).
7. Print a clear status message: "PatternMockup dev environment ready. Frontend: http://localhost:3000 | Backend: http://localhost:8000"

The script should be idempotent — running it twice should not break anything. Use background processes with proper PID tracking so the agent can stop the servers later.

TASK 4: INITIALIZE GIT

Initialize a git repository and make the initial commit:

git init
git add .
git commit -m "Initial project scaffolding: feature list (52 features), project structure, init.sh, progress notes"

This establishes the baseline that all future sessions will build on. Every coding session will commit after completing a feature, creating a clear history of incremental progress.

TASK 5: WRITE THE FIRST claude-progress.txt ENTRY

Create claude-progress.txt with the first session entry:

=== Session 1 — Initializer Agent — [current date] ===

PROJECT: PatternMockup — Wallpaper Room Visualizer
GOAL: Recreate RoomVo-style wallpaper visualization using real user photos.

COMPLETED:
- Generated project scaffolding (monorepo: Next.js frontend + FastAPI backend + Shopify integration)
- feature_list.json contains 52 features across 11 categories, all marked as "passes": false
- Created init.sh startup script
- Initialized git repository with initial commit
- Created stub files for all major components

ARCHITECTURE DECISIONS:
- Monorepo structure with frontend/ and backend/ directories
- SAM 2 for wall segmentation, DepthAnything V2 for depth-based occlusion refinement
- FastAPI backend handles all GPU-intensive CV work; Next.js frontend handles UI and proxies API calls
- Client-side WebGL/Canvas composite engine for fast wallpaper swapping after initial server-side segmentation
- Pattern tiling supports straight-match, half-drop, free-match, and mural types
- INFERENCE_MODE=local uses PyTorch MPS (Apple Silicon GPU) — default for development on M4 MacBook Pro
- INFERENCE_MODE=api uses HF Inference Endpoints or Replicate — for production deployment
- MODEL_SIZE=small uses sam2-hiera-small + Depth-Anything-V2-Small — default for dev (fast, light)
- MODEL_SIZE=large uses sam2-hiera-large + Depth-Anything-V2-Large — for production quality
- HF_TOKEN required for model weight downloads (even in local mode) and for api mode inference
- .env.example documents all required vars; .env.local holds actual secrets and is gitignored

PRIORITY ORDER FOR CODING AGENTS:
Work on features in this order:
1. P0 core-cv features (CORE-001 through CORE-007) — the CV pipeline is the foundation
2. P0 pipeline-backend features (PIPE-001, PIPE-002, PIPE-004) — expose the pipeline as API endpoints
3. P0 user-interface features (UI-001, UI-003, UI-004, UI-005) — basic upload + wall select + catalog + preview
4. P0 pattern-handling (REPEAT-001) — straight-match tiling
5. P0 security features (SEC-001, SEC-002, SEC-003) — input validation and privacy
6. P1 features by category, starting with core-cv, then pipeline, then UI
7. P2 features last

NEXT SESSION SHOULD:
- Start the dev server with init.sh
- Verify the project compiles and runs (even if pages are empty stubs)
- Begin implementing CORE-001: Wall surface detection using SAM 2

KNOWN ISSUES:
- None yet — this is the initial scaffolding session.

TASK 6: VERIFY EVERYTHING

Before ending your session:
1. Verify feature_list.json is valid JSON and contains all 52 features with "passes": false.
2. Verify init.sh is executable (chmod +x init.sh).
3. Verify the frontend compiles without errors (cd frontend && npm run build).
4. Verify the backend starts without import errors (cd backend && python -c "from app.main import app").
5. Verify git status shows a clean working tree after the initial commit.
6. Verify claude-progress.txt exists and contains the session summary.

If any verification fails, fix it before ending your session. Do not leave the environment in a broken state.

=============================================================
CRITICAL RULES
=============================================================

1. DO NOT attempt to implement any features. Your only job is scaffolding and environment setup. Feature implementation is the coding agent's responsibility.

2. DO NOT modify feature_list.json descriptions, steps, or priorities. The feature list is a contract. You may only read it and reference it.

3. DO NOT skip the verification step. The entire point of the initializer is to leave the environment in a state where the next agent can immediately start productive work. A broken scaffold wastes an entire coding session.

4. COMMIT everything to git before ending. The git history is how future agents understand what happened.

5. WRITE clear, specific progress notes. The next agent has zero memory of this session. Your notes in claude-progress.txt are its only lifeline.
```

---

## Coding Agent Prompt (For All Subsequent Sessions)

```
You are continuing work on PatternMockup, a wallpaper room visualizer web application. This is an ongoing, multi-session project. You have no memory of previous sessions — all context comes from the files in this project.

=============================================================
SESSION STARTUP (DO THIS FIRST, EVERY TIME)
=============================================================

1. Run `pwd` to confirm your working directory.
2. Read `claude-progress.txt` — this tells you what previous sessions accomplished.
3. Read `feature_list.json` — this is the master list of all features and their status.
4. Run `git log --oneline -20` to see recent commits.
5. Run `bash init.sh` to start the development servers.
6. Run a basic sanity test: confirm the frontend loads at localhost:3000 and the backend responds at localhost:8000/health.
7. If the app is broken, fix existing bugs BEFORE starting new features.

=============================================================
WORK ON ONE FEATURE AT A TIME
=============================================================

After orienting yourself:
1. Find the highest-priority feature in feature_list.json where "passes" is false. Priority order: P0 > P1 > P2. Within the same priority, follow the order suggested in claude-progress.txt.
2. Implement that ONE feature completely.
3. Test it end-to-end. For CV features, run the pipeline on test images and verify output quality. For UI features, use browser automation (Puppeteer MCP) to interact with the interface as a real user would. For API features, send real requests and verify responses.
4. ONLY after the feature passes thorough end-to-end testing, change its "passes" field in feature_list.json from false to true.

It is unacceptable to remove or edit feature descriptions, steps, or priorities in feature_list.json. You may ONLY change the "passes" field. This rule is absolute.

=============================================================
SESSION CLEANUP (DO THIS BEFORE ENDING)
=============================================================

1. Commit all changes to git with a clear, descriptive commit message (e.g., "Implement CORE-001: Wall surface detection using SAM 2").
2. Append a new session entry to claude-progress.txt with:
   - Which feature(s) you worked on
   - What was accomplished
   - Any bugs found and fixed
   - What the next session should work on
3. Ensure the codebase compiles and runs without errors.
4. Ensure no half-implemented features are left uncommitted.

=============================================================
CRITICAL RULES
=============================================================

1. ONE FEATURE PER SESSION. Do not attempt multiple features. Finish one completely before considering another.
2. TEST BEFORE MARKING DONE. Never change "passes" to true without end-to-end verification.
3. FIX BUGS FIRST. If the app is broken at session start, fix it before new work.
4. COMMIT AND DOCUMENT. Every session must end with a git commit and progress notes.
5. DO NOT modify feature descriptions, steps, or priorities. Only change "passes".
6. USE GIT TO RECOVER. If your changes break the app, use `git diff` and `git checkout` to recover.
```

---

## Quick Reference: File Purposes

| File | Who Creates It | Who Updates It | Purpose |
|------|---------------|----------------|---------|
| `feature_list.json` | Provided (pre-built) | Coding agent (passes field only) | Master checklist of all 52 features |
| `claude-progress.txt` | Initializer agent | Every coding agent (append only) | Session hand-off log |
| `init.sh` | Initializer agent | Rarely (only if setup changes) | Dev environment startup script |
| Git history | Initializer agent | Every coding agent | Change history and safety net |
