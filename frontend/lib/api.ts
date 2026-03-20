import type {
  SegmentationResult,
  CompositeRequest,
  CompositeResult,
  WallMask,
} from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/**
 * The backend response shape for /api/segment (snake_case from FastAPI).
 */
interface BackendWallMask {
  id: string;
  label: string;
  mask_data_url: string;
  bounding_box: [number, number, number, number];
  corners: [number, number][];
  homography: number[];
  confidence: number;
}

interface BackendSegmentResponse {
  image_width: number;
  image_height: number;
  walls: BackendWallMask[];
  depth_map?: string;
  processing_time_ms: number;
}

/**
 * The backend response shape for /api/composite (snake_case from FastAPI).
 */
interface BackendCompositeResponse {
  composited_image: string;
  processing_time_ms: number;
}

/**
 * Send a room photo to the backend for wall segmentation.
 * Returns wall masks, corner points, and homography matrices.
 *
 * SEC-001: image bytes are never persisted — the backend holds them in memory
 * only for the duration of this request.
 * SEC-002: MIME type / format validation is performed server-side by preprocessing.py.
 */
export async function segmentWalls(
  imageFile: File
): Promise<SegmentationResult> {
  const formData = new FormData();
  formData.append("image", imageFile);

  const response = await fetch("/api/segment", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(err.error ?? `Segmentation failed (${response.status})`);
  }

  const raw: BackendSegmentResponse = await response.json();

  // Convert snake_case backend response to camelCase frontend types
  const walls: WallMask[] = raw.walls.map((w) => ({
    id: w.id,
    label: w.label,
    maskDataUrl: w.mask_data_url,
    boundingBox: w.bounding_box,
    corners: w.corners,
    // Backend sends flat 9-element array; convert to 3x3 matrix
    homography: [
      [w.homography[0], w.homography[1], w.homography[2]],
      [w.homography[3], w.homography[4], w.homography[5]],
      [w.homography[6], w.homography[7], w.homography[8]],
    ],
  }));

  return {
    imageSize: [raw.image_width, raw.image_height],
    walls,
    depthMap: raw.depth_map,
  };
}

/**
 * Request a depth map for occlusion refinement.
 */
export async function estimateDepth(imageFile: File): Promise<string> {
  const formData = new FormData();
  formData.append("image", imageFile);

  const response = await fetch("/api/depth", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(err.error ?? `Depth estimation failed (${response.status})`);
  }

  const data = await response.json();
  return data.depth_map as string;
}

/**
 * Rasterize any image URL (including SVG data URLs) to a PNG data URL.
 *
 * cv2.imdecode on the backend cannot handle SVG, so we must convert to a
 * raster format before sending to /api/composite. We draw the image onto a
 * temporary canvas and export as PNG.
 *
 * The output is always 512×512 px which gives the tiling engine enough
 * resolution for a single pattern repeat.
 */
async function rasterizeImageUrl(url: string, maxSize = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      // Preserve the natural aspect ratio — squashing to a fixed square distorts
      // non-square pattern tiles, which the tiling engine then double-distorts
      // when it resizes to the correct repeat dimensions.
      const naturalW = img.naturalWidth || maxSize;
      const naturalH = img.naturalHeight || maxSize;
      const scale = Math.min(1, maxSize / Math.max(naturalW, naturalH));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(naturalW * scale);
      canvas.height = Math.round(naturalH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas 2D not available")); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${url.slice(0, 60)}`));
    img.src = url;
  });
}

/**
 * Request a composite render: warp wallpaper onto walls.
 * Sends selected wall data + pattern tile to the backend.
 *
 * Pattern tiles are rasterized to PNG before sending because the backend
 * uses cv2.imdecode which cannot handle SVG data URLs.
 */
export async function renderComposite(
  request: CompositeRequest
): Promise<CompositeResult> {
  // Rasterize all pattern tiles to PNG in parallel
  const wallIds = request.walls.map((w) => w.id);
  const rasterized = await Promise.all(
    wallIds.map((id) => rasterizeImageUrl(request.wallSelections[id]))
  );
  const rasterizedSelections: Record<string, string> = {};
  wallIds.forEach((id, i) => { rasterizedSelections[id] = rasterized[i]; });

  // Build the backend request format (snake_case)
  const backendRequest = {
    original_image: request.image,
    image_width: request.imageSize[0],
    image_height: request.imageSize[1],
    walls: request.walls.map((wall) => ({
      wall_id: wall.id,
      mask_data_url: wall.maskDataUrl,
      // Flatten 3x3 homography back to 9-element array
      homography: wall.homography.flat(),
      pattern_tile_data_url: rasterizedSelections[wall.id],
      pattern_metadata: {
        repeat_type: request.patternMetadata[wall.id]?.repeatType ?? "straight",
        repeat_width: request.patternMetadata[wall.id]?.repeatWidth ?? 21,
        repeat_height: request.patternMetadata[wall.id]?.repeatHeight ?? 21,
        roll_width: request.patternMetadata[wall.id]?.rollWidth ?? 20.5,
      },
    })),
    pixels_per_inch: 40.0,
  };

  const response = await fetch("/api/composite", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(backendRequest),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: response.statusText }));
    throw new Error(err.error ?? `Composite failed (${response.status})`);
  }

  const raw: BackendCompositeResponse = await response.json();

  return {
    imageDataUrl: raw.composited_image,
    processingTimeMs: raw.processing_time_ms,
  };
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
