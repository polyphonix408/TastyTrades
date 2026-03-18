import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * POST /api/depth
 * Proxy to FastAPI backend: DepthAnything V2 depth estimation.
 * Accepts a room photo, returns a depth map.
 */
export async function POST(request: NextRequest) {
  // TODO: Implement proxy to backend /api/depth
  // 1. Forward the image to FastAPI backend
  // 2. Return the depth map (grayscale PNG or float array)
  // 3. Handle errors and timeouts

  return NextResponse.json(
    { error: "Not implemented — depth endpoint stub" },
    { status: 501 }
  );
}
