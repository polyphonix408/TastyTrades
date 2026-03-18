"use client";

import { useState } from "react";
import type { WallpaperProduct } from "@/lib/types";

interface CatalogPanelProps {
  onSelect: (wallpaper: WallpaperProduct) => void;
  selectedId: string | null;
}

/**
 * Wallpaper catalog browser sidebar.
 *
 * Features (UI-004):
 * - Scrollable grid of wallpaper thumbnails
 * - Search by name or keyword
 * - Filter by color, style, and collection
 * - Click to preview on selected walls
 * - Lazy-loaded thumbnails for performance
 */
export default function CatalogPanel({ onSelect, selectedId }: CatalogPanelProps) {
  const [search, setSearch] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);

  // TODO: Fetch wallpaper products from Shopify or local catalog
  // TODO: Implement search filtering
  // TODO: Implement collection/color filtering
  // TODO: Implement lazy loading for thumbnails

  const collections = [
    "Damask & Baroque",
    "Floral & Botanical",
    "Geometric & Abstract",
    "Textured",
    "Tropical",
    "Vintage",
    "Children",
    "Bohemian",
  ];

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Wallpapers</h2>

        {/* Search */}
        <input
          type="search"
          placeholder="Search patterns..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Collection filters */}
      <div className="p-3 border-b border-gray-200 flex flex-wrap gap-1">
        <button
          onClick={() => setSelectedCollection(null)}
          className={`px-2 py-1 text-xs rounded-full border transition-colors ${
            selectedCollection === null
              ? "bg-blue-500 text-white border-blue-500"
              : "border-gray-300 text-gray-600 hover:border-gray-400"
          }`}
        >
          All
        </button>
        {collections.map((col) => (
          <button
            key={col}
            onClick={() => setSelectedCollection(col === selectedCollection ? null : col)}
            className={`px-2 py-1 text-xs rounded-full border transition-colors ${
              selectedCollection === col
                ? "bg-blue-500 text-white border-blue-500"
                : "border-gray-300 text-gray-600 hover:border-gray-400"
            }`}
          >
            {col}
          </button>
        ))}
      </div>

      {/* Wallpaper grid */}
      <div className="flex-1 overflow-y-auto p-3">
        {/* TODO: Render actual wallpaper products */}
        <div className="grid grid-cols-2 gap-2">
          <p className="col-span-2 text-center text-gray-400 text-sm py-8">
            Wallpaper catalog will load here
          </p>
        </div>
      </div>
    </div>
  );
}
