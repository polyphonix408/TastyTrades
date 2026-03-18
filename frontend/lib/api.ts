import type {
  SegmentationResult,
  CompositeRequest,
  CompositeResult,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * Send a room photo to the backend for wall segmentation.
 * Returns wall masks, corner points, and homography matrices.
 */
export async function segmentWalls(
  imageFile: File
): Promise<SegmentationResult> {
  // TODO: Implement — POST image to /api/segment
  // 1. Create FormData with the image file
  // 2. POST to backend
  // 3. Parse and return SegmentationResult
  throw new Error("Not implemented: segmentWalls");
}

/**
 * Request a depth map for occlusion refinement.
 */
export async function estimateDepth(imageFile: File): Promise<string> {
  // TODO: Implement — POST image to /api/depth
  // Returns base64-encoded depth map
  throw new Error("Not implemented: estimateDepth");
}

/**
 * Request a composite render: warp wallpaper onto walls.
 */
export async function renderComposite(
  request: CompositeRequest
): Promise<CompositeResult> {
  // TODO: Implement — POST composite request to /api/composite
  throw new Error("Not implemented: renderComposite");
}

/**
 * Health check for the backend.
 */
export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/health`);
    return response.ok;
  } catch {
    return false;
  }
}
