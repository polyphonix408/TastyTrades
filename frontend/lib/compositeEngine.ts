import type { WallMask } from "./types";

/**
 * Client-side composite engine.
 * After the server returns wall masks and homography matrices,
 * this engine performs tiling + perspective warp + composite in the browser
 * using Canvas 2D (with WebGL fallback for performance).
 *
 * This enables fast wallpaper swapping without round-tripping to the server.
 */

/**
 * Composite a wallpaper pattern onto a room photo client-side.
 *
 * @param originalImage - The original room photo
 * @param tiledTexture - Pre-tiled wallpaper texture (from tilingEngine)
 * @param wall - Wall mask and homography data
 * @param canvas - Target canvas element to render into
 */
export function compositeWallpaper(
  originalImage: HTMLImageElement,
  tiledTexture: OffscreenCanvas | HTMLCanvasElement,
  wall: WallMask,
  canvas: HTMLCanvasElement
): void {
  // TODO: Implement client-side composite
  // 1. Draw original image onto canvas
  // 2. Apply perspective warp to tiled texture using homography matrix
  // 3. Mask the warped texture to the wall segmentation boundary
  // 4. Extract luminance/shading layer from original wall region
  // 5. Blend wallpaper with shading using multiply or soft-light mode
  // 6. Composite result onto canvas, respecting occlusion mask
}

/**
 * Apply a 3x3 homography transform to an image using Canvas 2D.
 * For better performance, use the WebGL implementation.
 */
export function warpPerspective(
  source: OffscreenCanvas | HTMLCanvasElement,
  homography: number[][],
  outputWidth: number,
  outputHeight: number
): OffscreenCanvas {
  // TODO: Implement perspective warp using Canvas 2D
  // This is computationally expensive — WebGL version preferred
  const output = new OffscreenCanvas(outputWidth, outputHeight);
  return output;
}

/**
 * Check if WebGL is available for hardware-accelerated compositing.
 */
export function isWebGLAvailable(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      canvas.getContext("webgl2") || canvas.getContext("webgl")
    );
  } catch {
    return false;
  }
}
