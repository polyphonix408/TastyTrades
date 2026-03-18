"use client";

import { useState } from "react";
import type { VisualizerState, WallpaperProduct } from "@/lib/types";
import PhotoUpload from "./PhotoUpload";
import WallSelector from "./WallSelector";
import CatalogPanel from "./CatalogPanel";
import ComparisonSlider from "./ComparisonSlider";
import LoadingState from "./LoadingState";
import DownloadShare from "./DownloadShare";

const initialState: VisualizerState = {
  step: "upload",
  originalImage: null,
  segmentation: null,
  selectedWalls: new Set(),
  selectedWallpaper: null,
  compositeImage: null,
  error: null,
};

/**
 * Main visualizer component — orchestrates the full wallpaper preview workflow.
 *
 * Flow:
 * 1. User uploads a room photo (PhotoUpload)
 * 2. Backend segments walls (LoadingState while processing)
 * 3. User selects walls to wallpaper (WallSelector)
 * 4. User browses and selects a wallpaper (CatalogPanel)
 * 5. Composite is rendered and displayed (canvas)
 * 6. User can compare before/after (ComparisonSlider)
 * 7. User can download or share (DownloadShare)
 */
export default function Visualizer() {
  const [state, setState] = useState<VisualizerState>(initialState);

  // TODO: Implement state transitions and API calls
  // - handlePhotoUpload: upload photo -> call segmentWalls -> update state
  // - handleWallSelect: toggle wall selection
  // - handleWallpaperSelect: select wallpaper -> call renderComposite -> update state
  // - handleReset: reset to initial state

  return (
    <div className="flex flex-col lg:flex-row min-h-screen">
      {/* Left panel: Catalog browser (desktop) / Bottom sheet (mobile) */}
      <aside className="w-full lg:w-80 bg-white border-r border-gray-200 overflow-y-auto">
        <CatalogPanel
          onSelect={(wallpaper: WallpaperProduct) => {
            // TODO: Handle wallpaper selection
          }}
          selectedId={state.selectedWallpaper?.id ?? null}
        />
      </aside>

      {/* Main canvas area */}
      <div className="flex-1 flex flex-col items-center justify-center p-4">
        {state.step === "upload" && (
          <PhotoUpload
            onUpload={(file: File) => {
              // TODO: Handle photo upload
            }}
          />
        )}

        {state.step === "segmenting" && (
          <LoadingState message="Detecting walls..." />
        )}

        {(state.step === "selecting" || state.step === "previewing") && (
          <div className="relative w-full max-w-4xl">
            {/* TODO: Render room image on canvas */}
            <canvas
              id="visualizer-canvas"
              className="w-full h-auto rounded-lg shadow-lg"
            />

            {state.step === "selecting" && state.segmentation && (
              <WallSelector
                walls={state.segmentation.walls}
                selectedWalls={state.selectedWalls}
                onToggleWall={(wallId: string) => {
                  // TODO: Toggle wall selection
                }}
              />
            )}

            {state.compositeImage && state.originalImage && (
              <ComparisonSlider
                before={state.originalImage}
                after={state.compositeImage}
              />
            )}
          </div>
        )}

        {state.compositeImage && (
          <DownloadShare imageDataUrl={state.compositeImage} />
        )}

        {state.error && (
          <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg">
            {state.error}
          </div>
        )}
      </div>
    </div>
  );
}
