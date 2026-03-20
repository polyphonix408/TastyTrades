"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { VisualizerState, WallpaperProduct } from "@/lib/types";
import { segmentWalls, renderComposite, rasterizeSvgForSegmentation } from "@/lib/api";
import PhotoUpload from "./PhotoUpload";
import WallSelector from "./WallSelector";
import CatalogPanel from "./CatalogPanel";
import ComparisonSlider from "./ComparisonSlider";
import LoadingState from "./LoadingState";
import DownloadShare from "./DownloadShare";
import DEMO_ROOMS from "@/lib/demoRooms";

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
 * Multi-step flow (UI-001, UI-003, UI-004, UI-005):
 * 1. Upload  — user selects a room photo
 * 2. Segmenting — POST /api/segment, show spinner
 * 3. Selecting — overlay wall masks; user clicks walls to select
 * 4. Previewing — POST /api/composite after selecting wallpaper; show result
 *
 * UI-013: Responsive layout (Tailwind lg: breakpoint for sidebar)
 */
export default function Visualizer() {
  const [state, setState] = useState<VisualizerState>(initialState);
  const [compositing, setCompositing] = useState(false);

  // UI-007: Zoom state for the composite preview
  const [zoomScale, setZoomScale] = useState(1);
  const MIN_ZOOM = 0.5;
  const MAX_ZOOM = 4;
  const ZOOM_STEP = 0.5;

  // Store base64 data URL of the original image for composite requests.
  // Kept in a ref (not state) to avoid triggering re-renders on large blobs.
  const originalImageBase64Ref = useRef<string | null>(null);

  // Track rendered dimensions of the room image for WallSelector scaling
  const roomImgRef = useRef<HTMLImageElement>(null);
  const [renderedSize, setRenderedSize] = useState({ w: 0, h: 0 });

  // Update rendered size when image loads or window resizes
  const updateRenderedSize = useCallback(() => {
    if (roomImgRef.current) {
      setRenderedSize({
        w: roomImgRef.current.clientWidth,
        h: roomImgRef.current.clientHeight,
      });
    }
  }, []);

  useEffect(() => {
    window.addEventListener("resize", updateRenderedSize);
    return () => window.removeEventListener("resize", updateRenderedSize);
  }, [updateRenderedSize]);

  // ─── Step 1: Photo upload → segmentation ─────────────────────────────────
  const handlePhotoUpload = useCallback(
    async (file: File, previewUrl: string) => {
      setState((s) => ({
        ...s,
        step: "segmenting",
        originalImage: previewUrl,
        error: null,
        segmentation: null,
        selectedWalls: new Set(),
        compositeImage: null,
      }));

      // Convert file to base64 data URL for later composite requests.
      // We do this here (once) rather than on every composite call.
      const fileToBase64 = (f: File): Promise<string> =>
        new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(f);
        });
      originalImageBase64Ref.current = await fileToBase64(file);

      try {
        const result = await segmentWalls(file);

        if (result.walls.length === 0) {
          setState((s) => ({
            ...s,
            step: "selecting",
            segmentation: result,
            error: "No walls detected. Try a photo with clear wall surfaces visible.",
          }));
        } else {
          // Auto-select all walls initially
          const allWallIds = new Set(result.walls.map((w) => w.id));
          setState((s) => ({
            ...s,
            step: "selecting",
            segmentation: result,
            selectedWalls: allWallIds,
            error: null,
          }));
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Segmentation failed";
        setState((s) => ({
          ...s,
          step: "upload",
          error: msg,
        }));
      }
    },
    []
  );

  // ─── Step 2: Toggle wall selection ────────────────────────────────────────
  const handleToggleWall = useCallback((wallId: string) => {
    setState((s) => {
      const next = new Set(s.selectedWalls);
      if (next.has(wallId)) {
        next.delete(wallId);
      } else {
        next.add(wallId);
      }
      return { ...s, selectedWalls: next };
    });
  }, []);

  // UI-006: Select All / Deselect All
  const handleSelectAll = useCallback(() => {
    setState((s) => ({
      ...s,
      selectedWalls: new Set(s.segmentation?.walls.map((w) => w.id) ?? []),
    }));
  }, []);

  const handleDeselectAll = useCallback(() => {
    setState((s) => ({ ...s, selectedWalls: new Set() }));
  }, []);

  // ─── Step 3: Wallpaper selection → composite ──────────────────────────────
  const handleWallpaperSelect = useCallback(
    async (wallpaper: WallpaperProduct) => {
      setState((s) => ({
        ...s,
        selectedWallpaper: wallpaper,
        compositeImage: null,
        error: null,
      }));

      const { segmentation, selectedWalls } = state;
      const imageBase64 = originalImageBase64Ref.current;
      if (!segmentation || !imageBase64 || selectedWalls.size === 0) {
        setState((s) => ({ ...s, selectedWallpaper: wallpaper }));
        return;
      }

      setCompositing(true);
      try {
        // Only composite the selected walls
        const wallsToComposite = segmentation.walls.filter((w) =>
          selectedWalls.has(w.id)
        );

        const wallSelections: Record<string, string> = {};
        const patternMetadata: Record<string, typeof wallpaper.patternMetadata> = {};
        for (const w of wallsToComposite) {
          wallSelections[w.id] = wallpaper.patternTileUrl;
          patternMetadata[w.id] = wallpaper.patternMetadata;
        }

        const result = await renderComposite({
          image: imageBase64,
          imageSize: segmentation.imageSize,
          wallSelections,
          walls: wallsToComposite,
          patternMetadata,
        });

        setState((s) => ({
          ...s,
          step: "previewing",
          compositeImage: result.imageDataUrl,
          error: null,
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Composite failed";
        setState((s) => ({ ...s, error: msg }));
      } finally {
        setCompositing(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.segmentation, state.selectedWalls]
  );

  // Re-trigger composite when wall selection changes while a wallpaper is already selected
  const handleApplyWallpaper = useCallback(() => {
    if (state.selectedWallpaper) {
      handleWallpaperSelect(state.selectedWallpaper);
    }
  }, [state.selectedWallpaper, handleWallpaperSelect]);

  // ─── Reset ────────────────────────────────────────────────────────────────
  const handleReset = useCallback(() => {
    setState(initialState);
    setRenderedSize({ w: 0, h: 0 });
    originalImageBase64Ref.current = null;
    setZoomScale(1);
  }, []);

  // UI-002: Demo room selection — rasterizes SVG to PNG (backend cannot decode SVG),
  // then runs through the same handlePhotoUpload flow.
  const handleDemoRoomSelect = useCallback(
    async (dataUrl: string, label: string) => {
      // Rasterize SVG → PNG: Pillow/cv2 on the backend cannot read SVG.
      // Also scales up to ≥1000px so the 480px minimum-dimension check passes.
      const pngDataUrl = await rasterizeSvgForSegmentation(dataUrl);
      const res = await fetch(pngDataUrl);
      const blob = await res.blob();
      const file = new File([blob], `${label.replace(/\s+/g, "-").toLowerCase()}.png`, {
        type: "image/png",
      });
      // Keep the original SVG as the visual preview; send the rasterized PNG to the backend
      await handlePhotoUpload(file, dataUrl);
    },
    [handlePhotoUpload]
  );

  // ─── Step indicator ───────────────────────────────────────────────────────
  const stepLabel = {
    upload: "Step 1: Upload a room photo",
    segmenting: "Step 2: Detecting walls…",
    selecting: "Step 2: Select walls to wallpaper",
    previewing: "Step 3: Wallpaper preview",
  }[state.step];

  return (
    <div className="flex flex-col lg:flex-row min-h-screen bg-gray-50">
      {/* ── Sidebar: Catalog ── */}
      <aside className="w-full lg:w-80 xl:w-96 bg-white border-b lg:border-b-0 lg:border-r border-gray-200 flex flex-col lg:h-screen lg:sticky lg:top-0">
        {/* Brand header */}
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">PatternMockup</h1>
            <p className="text-xs text-gray-500">Wallpaper Room Visualizer</p>
          </div>
          {state.step !== "upload" && (
            <button
              onClick={handleReset}
              className="text-xs text-gray-500 hover:text-gray-700 underline"
            >
              Start over
            </button>
          )}
        </div>

        {/* Step hint */}
        <div className="px-4 py-2 bg-blue-50 border-b border-blue-100">
          <p className="text-xs text-blue-700 font-medium">{stepLabel}</p>
        </div>

        <div className="flex-1 overflow-hidden">
          <CatalogPanel
            onSelect={handleWallpaperSelect}
            selectedId={state.selectedWallpaper?.id ?? null}
          />
        </div>

        {/* Apply button (only when walls are selected and wallpaper is chosen) */}
        {state.step === "selecting" && state.selectedWallpaper && state.selectedWalls.size > 0 && (
          <div className="p-4 border-t border-gray-200">
            <button
              onClick={handleApplyWallpaper}
              disabled={compositing}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-lg transition-colors"
            >
              {compositing ? "Applying…" : "Apply Wallpaper"}
            </button>
          </div>
        )}
      </aside>

      {/* ── Main area ── */}
      <main className="flex-1 flex flex-col items-center justify-center p-4 md:p-8 min-h-[60vh] lg:min-h-screen">

        {/* ── Step 1: Upload ── */}
        {state.step === "upload" && (
          <div className="w-full max-w-2xl flex flex-col items-center gap-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold text-gray-800 mb-2">
                Visualize wallpaper in your room
              </h2>
              <p className="text-gray-500">
                Upload a photo of your room and see how any pattern looks on your walls.
              </p>
            </div>
            <PhotoUpload onUpload={handlePhotoUpload} />

            {/* UI-002: Demo room gallery */}
            <div className="w-full">
              <p className="text-sm text-gray-500 mb-3 text-center font-medium">
                — or try a demo room —
              </p>
              <div className="grid grid-cols-3 gap-3">
                {DEMO_ROOMS.map((room) => (
                  <button
                    key={room.id}
                    onClick={() => handleDemoRoomSelect(room.dataUrl, room.label)}
                    className="rounded-xl overflow-hidden border-2 border-transparent hover:border-blue-400 transition-all shadow hover:shadow-md group"
                    title={`Try ${room.label}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={room.dataUrl}
                      alt={room.label}
                      className="w-full aspect-video object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="bg-white px-2 py-1 text-center">
                      <p className="text-xs text-gray-600 font-medium truncate">{room.label}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Step 2a: Segmenting ── */}
        {state.step === "segmenting" && (
          <div className="w-full max-w-2xl flex flex-col items-center gap-6">
            {state.originalImage && (
              <div className="w-full rounded-xl overflow-hidden shadow border border-gray-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={state.originalImage}
                  alt="Your room"
                  className="w-full h-auto max-h-64 object-cover opacity-60"
                />
              </div>
            )}
            <LoadingState
              message="Detecting walls with AI… this may take 10–30 seconds"
              progress={undefined}
            />
          </div>
        )}

        {/* ── Step 2b: Selecting + Step 3: Previewing ── */}
        {(state.step === "selecting" || state.step === "previewing") && (
          <div className="w-full max-w-5xl flex flex-col gap-4">

            {/* Instruction bar */}
            {state.step === "selecting" && (
              <div className="flex items-center gap-3 p-3 bg-white border border-gray-200 rounded-xl shadow-sm">
                <span className="text-2xl">👆</span>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    Click walls to select / deselect
                  </p>
                  <p className="text-xs text-gray-500">
                    {state.selectedWalls.size} wall{state.selectedWalls.size !== 1 ? "s" : ""} selected
                    — then pick a pattern from the sidebar
                  </p>
                </div>
              </div>
            )}

            {/* Room image with overlay */}
            <div className="relative w-full rounded-xl overflow-hidden shadow-lg border border-gray-200 bg-black">
              {/* Show composite in preview step, original in selecting step */}
              {state.step === "previewing" && state.compositeImage && state.originalImage ? (
                <div className="overflow-auto">
                  <div
                    style={{
                      transform: `scale(${zoomScale})`,
                      transformOrigin: "top left",
                      width: `${100 / zoomScale}%`,
                    }}
                  >
                    <ComparisonSlider
                      before={state.originalImage}
                      after={state.compositeImage}
                    />
                  </div>
                </div>
              ) : (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    ref={roomImgRef}
                    src={state.originalImage ?? ""}
                    alt="Your room"
                    className="w-full h-auto block"
                    onLoad={updateRenderedSize}
                  />
                  {state.step === "selecting" && state.segmentation && renderedSize.w > 0 && (
                    <WallSelector
                      walls={state.segmentation.walls}
                      selectedWalls={state.selectedWalls}
                      onToggleWall={handleToggleWall}
                      onSelectAll={handleSelectAll}
                      onDeselectAll={handleDeselectAll}
                      renderedWidth={renderedSize.w}
                      renderedHeight={renderedSize.h}
                      imageWidth={state.segmentation.imageSize[0]}
                      imageHeight={state.segmentation.imageSize[1]}
                    />
                  )}
                </>
              )}

              {/* Compositing spinner overlay */}
              {compositing && (
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                  <LoadingState message="Applying wallpaper…" />
                </div>
              )}
            </div>

            {/* Actions below image */}
            <div className="flex flex-wrap items-center gap-3">
              {state.step === "previewing" && state.compositeImage && (
                <>
                  <DownloadShare imageDataUrl={state.compositeImage} />
                  <button
                    onClick={() => {
                      setState((s) => ({ ...s, step: "selecting", compositeImage: null }));
                      setZoomScale(1);
                    }}
                    className="px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium"
                  >
                    Change walls
                  </button>
                  {/* UI-007: Zoom controls */}
                  <div className="flex items-center gap-1 bg-white border border-gray-300 rounded-lg overflow-hidden">
                    <button
                      onClick={() => setZoomScale((s) => Math.max(MIN_ZOOM, s - ZOOM_STEP))}
                      disabled={zoomScale <= MIN_ZOOM}
                      className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors text-sm font-medium"
                      title="Zoom out"
                    >
                      −
                    </button>
                    <button
                      onClick={() => setZoomScale(1)}
                      className="px-2 py-2 text-xs text-gray-500 hover:bg-gray-50 transition-colors min-w-[44px] text-center"
                      title="Reset zoom"
                    >
                      {Math.round(zoomScale * 100)}%
                    </button>
                    <button
                      onClick={() => setZoomScale((s) => Math.min(MAX_ZOOM, s + ZOOM_STEP))}
                      disabled={zoomScale >= MAX_ZOOM}
                      className="px-3 py-2 text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors text-sm font-medium"
                      title="Zoom in"
                    >
                      +
                    </button>
                  </div>
                </>
              )}

              {/* Wall selection summary chips */}
              {state.step === "selecting" && state.segmentation && (
                <div className="flex flex-wrap gap-2">
                  {state.segmentation.walls.map((wall) => (
                    <button
                      key={wall.id}
                      onClick={() => handleToggleWall(wall.id)}
                      className={`
                        px-3 py-1 rounded-full text-xs font-medium border transition-colors
                        ${state.selectedWalls.has(wall.id)
                          ? "bg-blue-500 text-white border-blue-500"
                          : "bg-white text-gray-600 border-gray-300 hover:border-gray-400"}
                      `}
                    >
                      {wall.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Error display ── */}
        {state.error && (
          <div className="mt-4 w-full max-w-2xl p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">
            <strong>Error:</strong> {state.error}
          </div>
        )}
      </main>
    </div>
  );
}
