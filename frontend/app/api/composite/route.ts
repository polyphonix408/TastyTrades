import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * POST /api/composite
 * Proxy to FastAPI backend: warp + blend + composite wallpaper onto walls.
 * Accepts wall masks, homography data, and pattern tile.
 */
export async function POST(request: NextRequest) {
  // TODO: Implement proxy to backend /api/composite
  // 1. Forward masks, pattern image, and homography data to FastAPI
  // 2. Return the composited image (JPEG)
  // 3. Handle errors and timeouts

  return NextResponse.json(
    { error: "Not implemented — composite endpoint stub" },
    { status: 501 }
  );
}
