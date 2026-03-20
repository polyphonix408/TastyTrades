"use client";

import { useEffect, useRef } from "react";
import type { WallMask } from "@/lib/types";

interface WallSelectorProps {
  /** Detected walls from the segmentation response */
  walls: WallMask[];
  /** IDs of currently selected walls */
  selectedWalls: Set<string>;
  /** Called when the user clicks a wall overlay */
  onToggleWall: (wallId: string) => void;
  /** Called to select all walls */
  onSelectAll: () => void;
  /** Called to deselect all walls */
  onDeselectAll: () => void;
  /**
   * Dimensions of the room image as rendered on screen (not the original pixel size).
   * Used to scale bounding boxes correctly.
   */
  renderedWidth: number;
  renderedHeight: number;
  /** Original image pixel dimensions (from segmentation result) */
  imageWidth: number;
  imageHeight: number;
}

// Stable color palette for up to 8 walls
const WALL_COLORS = [
  { unselected: "rgba(99,102,241,0.25)", selected: "rgba(99,102,241,0.5)", border: "#6366f1" },  // indigo
  { unselected: "rgba(16,185,129,0.25)", selected: "rgba(16,185,129,0.5)", border: "#10b981" },  // emerald
  { unselected: "rgba(245,158,11,0.25)", selected: "rgba(245,158,11,0.5)", border: "#f59e0b" },  // amber
  { unselected: "rgba(239,68,68,0.25)",  selected: "rgba(239,68,68,0.5)",  border: "#ef4444" },  // red
  { unselected: "rgba(14,165,233,0.25)", selected: "rgba(14,165,233,0.5)", border: "#0ea5e9" },  // sky
  { unselected: "rgba(168,85,247,0.25)", selected: "rgba(168,85,247,0.5)", border: "#a855f7" },  // purple
  { unselected: "rgba(236,72,153,0.25)", selected: "rgba(236,72,153,0.5)", border: "#ec4899" },  // pink
  { unselected: "rgba(20,184,166,0.25)", selected: "rgba(20,184,166,0.5)", border: "#14b8a6" },  // teal
];

/**
 * Wall selection overlay — renders colored overlays on detected walls using canvas.
 *
 * Features (UI-003, UI-006):
 * - Each wall gets a unique color overlay
 * - Selected walls get a brighter, more opaque fill
 * - Click anywhere in a bounding box to toggle that wall
 * - Wall label shown at center of bounding box
 * - Select All / Deselect All toggle button
 * - "Feature wall mode" label when exactly one wall is selected
 */
export default function WallSelector({
  walls,
  selectedWalls,
  onToggleWall,
  onSelectAll,
  onDeselectAll,
  renderedWidth,
  renderedHeight,
  imageWidth,
  imageHeight,
}: WallSelectorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Scale factors from original image coords → rendered display coords
  const scaleX = imageWidth > 0 ? renderedWidth / imageWidth : 1;
  const scaleY = imageHeight > 0 ? renderedHeight / imageHeight : 1;

  // Draw mask overlays onto the canvas whenever walls or selection changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || renderedWidth === 0 || renderedHeight === 0) return;
    canvas.width = renderedWidth;
    canvas.height = renderedHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, renderedWidth, renderedHeight);

    /**
     * Load a single wall's mask image and return the offscreen canvas with the overlay.
     * Uses Promise to allow parallel loading with deterministic draw order.
     */
    const loadWallOverlay = (
      wall: (typeof walls)[number],
      idx: number
    ): Promise<OffscreenCanvas> => {
      return new Promise((resolve, reject) => {
        const color = WALL_COLORS[idx % WALL_COLORS.length];
        const isSelected = selectedWalls.has(wall.id);

        const img = new Image();
        img.onload = () => {
          // ── Decode the mask at original image resolution ──
          const maskOffscreen = new OffscreenCanvas(imageWidth, imageHeight);
          const maskCtx = maskOffscreen.getContext("2d");
          if (!maskCtx) { reject(new Error("no maskCtx")); return; }
          maskCtx.drawImage(img, 0, 0, imageWidth, imageHeight);
          const maskData = maskCtx.getImageData(0, 0, imageWidth, imageHeight).data;

          // ── Build a colored overlay at display resolution ──
          const fillColor = isSelected ? color.selected : color.unselected;
          const rgba = parseCssRgba(fillColor);

          const wallOffscreen = new OffscreenCanvas(renderedWidth, renderedHeight);
          const wallCtx = wallOffscreen.getContext("2d");
          if (!wallCtx) { reject(new Error("no wallCtx")); return; }
          const overlay = wallCtx.createImageData(renderedWidth, renderedHeight);

          for (let dy = 0; dy < renderedHeight; dy++) {
            for (let dx = 0; dx < renderedWidth; dx++) {
              const sx = Math.min(Math.round(dx / scaleX), imageWidth - 1);
              const sy = Math.min(Math.round(dy / scaleY), imageHeight - 1);
              const maskIdx = (sy * imageWidth + sx) * 4;
              if (maskData[maskIdx] > 127) {
                const outIdx = (dy * renderedWidth + dx) * 4;
                overlay.data[outIdx]     = rgba.r;
                overlay.data[outIdx + 1] = rgba.g;
                overlay.data[outIdx + 2] = rgba.b;
                overlay.data[outIdx + 3] = Math.round(rgba.a * 255);
              }
            }
          }
          wallCtx.putImageData(overlay, 0, 0);

          // Store color metadata on the offscreen canvas for later border/label drawing
          (wallOffscreen as OffscreenCanvas & { _meta: unknown })._meta = {
            color, isSelected, wall,
          };

          resolve(wallOffscreen);
        };
        img.onerror = () => reject(new Error(`Failed to load mask for ${wall.id}`));
        img.src = wall.maskDataUrl;
      });
    };

    // Load all walls in parallel, then draw in stable index order
    Promise.all(walls.map((wall, idx) => loadWallOverlay(wall, idx)))
      .then((offscreens) => {
        // Draw all overlays in index order so later walls' labels never race-overdraw
        offscreens.forEach((wallOffscreen, idx) => {
          const meta = (wallOffscreen as OffscreenCanvas & {
            _meta: { color: typeof WALL_COLORS[0]; isSelected: boolean; wall: WallMask };
          })._meta;
          const { color, isSelected, wall } = meta;

          // ── Composite overlay onto the shared canvas ──
          ctx.drawImage(wallOffscreen, 0, 0);

          // ── Bounding-box border ──
          const [bx, by, bw, bh] = wall.boundingBox;
          ctx.strokeStyle = color.border;
          ctx.lineWidth = isSelected ? 3 : 2;
          ctx.setLineDash(isSelected ? [] : [6, 3]);
          ctx.strokeRect(bx * scaleX, by * scaleY, bw * scaleX, bh * scaleY);
          ctx.setLineDash([]);

          // ── Label ──
          const cx = (bx + bw / 2) * scaleX;
          const cy = (by + bh / 2) * scaleY;
          ctx.font = "bold 14px system-ui, sans-serif";
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          const text = wall.label;
          const tm = ctx.measureText(text);
          ctx.fillStyle = "rgba(0,0,0,0.65)";
          ctx.fillRect(cx - tm.width / 2 - 6, cy - 12, tm.width + 12, 24);
          ctx.fillStyle = "#ffffff";
          ctx.fillText(text, cx, cy);

          // suppress unused idx warning
          void idx;
        });
      })
      .catch(() => {
        // If any mask fails to load, leave canvas as-is (already cleared)
      });
  }, [walls, selectedWalls, renderedWidth, renderedHeight, imageWidth, imageHeight, scaleX, scaleY]);

  /** Find which wall (if any) contains the click point */
  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    // Convert click to original image coords
    const imgX = clickX / scaleX;
    const imgY = clickY / scaleY;

    // Find the topmost (last in list) wall whose bounding box contains the point
    for (let i = walls.length - 1; i >= 0; i--) {
      const wall = walls[i];
      const [bx, by, bw, bh] = wall.boundingBox;
      if (imgX >= bx && imgX <= bx + bw && imgY >= by && imgY <= by + bh) {
        onToggleWall(wall.id);
        return;
      }
    }
  };

  // UI-006: wall mode label
  const allSelected = walls.every((w) => selectedWalls.has(w.id));
  const wallCountLabel =
    selectedWalls.size === 1
      ? "Feature wall mode"
      : `${selectedWalls.size} wall${selectedWalls.size !== 1 ? "s" : ""} selected`;

  return (
    <>
      {/* UI-006: Select All / Deselect All toolbar — rendered above the canvas */}
      <div className="absolute top-2 right-2 flex items-center gap-2 z-10">
        <span className="px-2 py-0.5 bg-black/60 text-white text-xs rounded-full font-medium">
          {wallCountLabel}
        </span>
        <button
          onClick={allSelected ? onDeselectAll : onSelectAll}
          className="px-2 py-0.5 bg-white/90 hover:bg-white text-gray-800 text-xs rounded-full font-medium shadow transition-colors"
        >
          {allSelected ? "Deselect All" : "Select All"}
        </button>
      </div>
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full cursor-pointer"
        onClick={handleClick}
        aria-label="Wall selection overlay — click a wall to select it"
        role="img"
      />
    </>
  );
}

/** Parse "rgba(r,g,b,a)" CSS string into components */
function parseCssRgba(css: string): { r: number; g: number; b: number; a: number } {
  const m = css.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return { r: 99, g: 102, b: 241, a: 0.4 };
  return {
    r: parseInt(m[1]),
    g: parseInt(m[2]),
    b: parseInt(m[3]),
    a: m[4] !== undefined ? parseFloat(m[4]) : 1,
  };
}
