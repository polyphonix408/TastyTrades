import type { PatternMetadata, RepeatType } from "./types";

/**
 * Pattern tiling engine.
 * Takes a single wallpaper repeat tile and generates a seamlessly tiled
 * texture at the correct real-world scale for a given wall area.
 *
 * Supports:
 * - straight: strips align horizontally
 * - half-drop: every other strip is offset by half the repeat height
 * - free-match: no alignment required, overlap-blended edges
 * - mural: single image scaled to cover the entire wall, no tiling
 */

/**
 * Generate a tiled texture covering the given dimensions.
 *
 * @param patternImage - The source pattern tile as an HTMLImageElement or ImageBitmap
 * @param metadata - Pattern repeat metadata (type, dimensions)
 * @param wallWidthPx - Target wall width in pixels
 * @param wallHeightPx - Target wall height in pixels
 * @param pixelsPerInch - Scale factor: how many pixels represent one inch on the wall
 * @returns An OffscreenCanvas (or Canvas) containing the tiled texture
 */
export function generateTiledTexture(
  patternImage: HTMLImageElement | ImageBitmap,
  metadata: PatternMetadata,
  wallWidthPx: number,
  wallHeightPx: number,
  pixelsPerInch: number
): OffscreenCanvas {
  // TODO: Implement tiling engine
  // 1. Calculate tile size in pixels from metadata.repeatWidth/Height and pixelsPerInch
  // 2. Based on metadata.repeatType, call the appropriate tiling function
  // 3. Return an OffscreenCanvas with the complete tiled texture

  const canvas = new OffscreenCanvas(wallWidthPx, wallHeightPx);
  // Stub: return empty canvas
  return canvas;
}

/** Straight-match tiling: simple grid repetition */
export function tileStraight(
  ctx: OffscreenCanvasRenderingContext2D,
  pattern: HTMLImageElement | ImageBitmap,
  tileW: number,
  tileH: number,
  canvasW: number,
  canvasH: number
): void {
  // TODO: Implement straight-match tiling
}

/** Half-drop tiling: every other column offset by half the repeat height */
export function tileHalfDrop(
  ctx: OffscreenCanvasRenderingContext2D,
  pattern: HTMLImageElement | ImageBitmap,
  tileW: number,
  tileH: number,
  canvasW: number,
  canvasH: number
): void {
  // TODO: Implement half-drop tiling
}

/** Free-match tiling: random placement with overlap blending */
export function tileFreeMatch(
  ctx: OffscreenCanvasRenderingContext2D,
  pattern: HTMLImageElement | ImageBitmap,
  tileW: number,
  tileH: number,
  canvasW: number,
  canvasH: number
): void {
  // TODO: Implement free-match tiling
}

/** Mural: scale single image to cover entire wall */
export function tileMural(
  ctx: OffscreenCanvasRenderingContext2D,
  pattern: HTMLImageElement | ImageBitmap,
  canvasW: number,
  canvasH: number
): void {
  // TODO: Implement mural scaling
}
