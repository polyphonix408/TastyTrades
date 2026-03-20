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
 * Preserves natural aspect ratio, downscaling to maxSize on the longest edge.
 */
export async function rasterizeImageUrl(url: string, maxSize = 512): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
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
 * Rasterize an SVG data URL to a PNG sized for segmentation.
 * Scales UP to at least 1000px on the longest edge so the backend's
 * minimum-dimension check (480px) always passes.
 */
export async function rasterizeSvgForSegmentation(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const nW = img.naturalWidth || 400;
      const nH = img.naturalHeight || 300;
      // Ensure the longest edge is at least 1000px
      const targetLong = Math.max(nW, nH, 1000);
      const scale = targetLong / Math.max(nW, nH);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(nW * scale);
      canvas.height = Math.round(nH * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas 2D not available")); return; }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("Failed to rasterize SVG demo room"));
    img.src = dataUrl;
  });
}

/**
 * Resize an image data URL to exact pixel dimensions using a canvas.
 * Used to align the composite image with the segmentation homography coordinates —
 * both must be in the same pixel space or the warp produces wrong results.
 */
async function resizeImageDataUrl(
  dataUrl: string,
  targetWidth: number,
  targetHeight: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      if (img.naturalWidth === targetWidth && img.naturalHeight === targetHeight) {
        resolve(dataUrl);
        return;
      }
      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) { reject(new Error("Canvas 2D not available")); return; }
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      resolve(canvas.toDataURL("image/jpeg", 0.92));
    };
    img.onerror = () => reject(new Error("Failed to resize image for composite"));
    img.src = dataUrl;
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
  const [segWidth, segHeight] = request.imageSize;

  // Critical: resize original image to match segmentation dimensions.
  // Homography matrices are in segmentation-space pixel coordinates.
  // If the original file is larger (e.g. a 4032px phone photo preprocessed to 2048px),
  // applying the homography to the full-res image shifts the warp to the wrong region
  // and BORDER_REPLICATE fills the wall with edge pixels — appearing as a solid color.
  const imageForComposite = await resizeImageDataUrl(request.image, segWidth, segHeight);

  // Rasterize all pattern tiles to PNG in parallel
  const wallIds = request.walls.map((w) => w.id);
  const rasterized = await Promise.all(
    wallIds.map((id) => rasterizeImageUrl(request.wallSelections[id]))
  );
  const rasterizedSelections: Record<string, string> = {};
  wallIds.forEach((id, i) => { rasterizedSelections[id] = rasterized[i]; });

  // Estimate pixels-per-inch from image width.
  // Assume the image captures ~12 feet (144 inches) of room width — gives ~14 PPI
  // at 2048px. This keeps a 21" wallpaper repeat at ~294px, showing ~7 tiles across
  // a full wall. Much better than the old hardcoded 40 PPI (= 840px tiles, only 1 repeat visible).
  const pixels_per_inch = Math.max(6, Math.round(segWidth / 144));

  // Build the backend request format (snake_case)
  const backendRequest = {
    original_image: imageForComposite,
    image_width: segWidth,
    image_height: segHeight,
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
    pixels_per_inch,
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
