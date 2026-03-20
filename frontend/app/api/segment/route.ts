import { NextRequest, NextResponse } from "next/server";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * POST /api/segment
 * Proxy to FastAPI backend: SAM 2 wall segmentation.
 * Accepts a room photo as multipart form data, returns wall masks + homography.
 *
 * SEC-003: HTTPS is handled at the reverse-proxy layer in production.
 * In local dev we communicate directly over HTTP on localhost.
 */
export async function POST(request: NextRequest) {
  try {
    // Forward the multipart form data directly to the FastAPI backend.
    // Do not set Content-Type manually — fetch sets it with the multipart boundary.
    const formData = await request.formData();

    const backendResponse = await fetch(`${BACKEND_URL}/api/segment`, {
      method: "POST",
      body: formData,
    });

    if (!backendResponse.ok) {
      const errorText = await backendResponse.text();
      return NextResponse.json(
        { error: `Backend error: ${errorText}` },
        { status: backendResponse.status }
      );
    }

    const data = await backendResponse.json();
    return NextResponse.json(data);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: `Segment proxy failed: ${message}` },
      { status: 502 }
    );
  }
}
