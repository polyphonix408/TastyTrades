"use client";

import { useCallback, useRef, useState } from "react";

interface ComparisonSliderProps {
  before: string;
  after: string;
}

/**
 * Before/after comparison slider.
 *
 * Features (UI-008):
 * - Draggable vertical slider to reveal original vs wallpapered room
 * - Works on desktop (mouse drag) and mobile (touch drag)
 * - Pixel-aligned composite — no offset between before and after
 */
export default function ComparisonSlider({ before, after }: ComparisonSliderProps) {
  const [sliderPosition, setSliderPosition] = useState(50); // percent
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const updateSlider = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const percent = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setSliderPosition(percent);
  }, []);

  // TODO: Add keyboard support (arrow keys) for accessibility
  // TODO: Verify pixel alignment between before/after images

  return (
    <div
      ref={containerRef}
      className="relative w-full select-none cursor-col-resize"
      onMouseMove={(e) => { if (isDragging.current) updateSlider(e.clientX); }}
      onMouseUp={() => { isDragging.current = false; }}
      onMouseLeave={() => { isDragging.current = false; }}
      onTouchMove={(e) => updateSlider(e.touches[0].clientX)}
    >
      {/* After image (full width) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={after} alt="Room with wallpaper" className="w-full h-auto block" />

      {/* Before image (clipped) */}
      <div
        className="absolute inset-0 overflow-hidden"
        style={{ width: `${sliderPosition}%` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={before}
          alt="Original room"
          className="w-full h-auto block"
          style={{
            // Stretch the "before" image to fill its clipped container so it stays
            // pixel-aligned with the "after" image beneath it.
            // Guard against divide-by-zero when sliderPosition is 0.
            width: sliderPosition > 0 ? `${100 / (sliderPosition / 100)}%` : "100%",
            maxWidth: "none",
          }}
        />
      </div>

      {/* Slider handle */}
      <div
        className="absolute top-0 bottom-0 w-0.5 bg-white shadow-lg cursor-col-resize"
        style={{ left: `${sliderPosition}%` }}
        onMouseDown={() => { isDragging.current = true; }}
        onTouchStart={(e) => updateSlider(e.touches[0].clientX)}
      >
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white shadow-lg flex items-center justify-center">
          <span className="text-gray-600 text-xs">⇔</span>
        </div>
      </div>
    </div>
  );
}
