"use client";

import type { WallMask } from "@/lib/types";

interface WallSelectorProps {
  walls: WallMask[];
  selectedWalls: Set<string>;
  onToggleWall: (wallId: string) => void;
}

/**
 * Wall selection overlay — shows colored overlays on detected walls.
 * Users click individual walls to select/deselect them for wallpaper application.
 *
 * Features (UI-003):
 * - Colored semi-transparent overlays on each detected wall
 * - Click to toggle selection
 * - Visual distinction between selected and unselected walls
 */
export default function WallSelector({
  walls,
  selectedWalls,
  onToggleWall,
}: WallSelectorProps) {
  // TODO: Implement wall selection overlays
  // 1. Render each wall mask as a colored overlay on the canvas
  // 2. Handle click events to detect which wall was clicked
  // 3. Highlight selected walls differently from unselected ones

  return (
    <div className="absolute inset-0">
      {/* TODO: Render wall mask overlays */}
      {walls.map((wall) => (
        <button
          key={wall.id}
          className={`
            absolute border-2 rounded transition-colors
            ${selectedWalls.has(wall.id) ? "border-blue-500 bg-blue-500/20" : "border-gray-400 bg-gray-400/10 hover:bg-gray-400/20"}
          `}
          style={{
            // TODO: Position based on wall bounding box
            left: `${wall.boundingBox[0]}px`,
            top: `${wall.boundingBox[1]}px`,
            width: `${wall.boundingBox[2]}px`,
            height: `${wall.boundingBox[3]}px`,
          }}
          onClick={() => onToggleWall(wall.id)}
          aria-label={`Select ${wall.label}`}
        >
          <span className="text-sm font-medium text-white bg-black/50 px-2 py-1 rounded">
            {wall.label}
          </span>
        </button>
      ))}
    </div>
  );
}
