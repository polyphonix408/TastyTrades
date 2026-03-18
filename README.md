# PatternMockup — Wallpaper Room Visualizer

A RoomVo-style wallpaper mockup tool that lets users upload a photo of their room, automatically detects and segments wall surfaces, and composites wallpaper patterns onto those walls with realistic perspective, lighting, and shadow preservation.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React, TypeScript, Tailwind CSS
- **Backend**: Python (FastAPI) for computer vision pipeline
- **CV Models**: SAM 2 (wall segmentation), DepthAnything V2 (depth estimation), OpenCV
- **Target**: Shopify storefront integration

## Quick Start

```bash
# Set up your environment variables
cp .env.example .env.local
# Edit .env.local and add your HF_TOKEN

# Run the dev environment
bash init.sh
```

Frontend: http://localhost:3000
Backend: http://localhost:8000

## Project Structure

```
patternmockup/
├── frontend/          # Next.js 14 app
├── backend/           # Python FastAPI CV pipeline
├── shopify/           # Shopify app integration
├── feature_list.json  # 52 features across 11 categories
├── claude-progress.txt # Session hand-off log
└── init.sh            # Dev environment startup
```

## Feature Progress

See `feature_list.json` for the complete feature list and current status.
See `claude-progress.txt` for session-by-session progress notes.
