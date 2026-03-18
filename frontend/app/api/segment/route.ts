import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * POST /api/segment
 * Proxy to FastAPI backend: SAM 2 wall segmentation.
 * Accepts a room photo, returns wall masks.
 */
export async function POST(request: NextRequest) {
  // TODO: Implement proxy to backend /api/segment
  // 1. Forward the multipart form data (image) to the FastAPI backend
  // 2. Return the segmentation masks (PNG alpha or RLE-encoded)
  // 3. Handle errors and timeouts gracefully

  return NextResponse.json(
    { error: "Not implemented — segment endpoint stub" },
    { status: 501 }
  );
}
