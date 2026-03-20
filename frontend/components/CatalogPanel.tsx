"use client";

import { useEffect, useMemo, useState } from "react";
import type { WallpaperProduct, RepeatType } from "@/lib/types";

// REPEAT-004: Badge display for repeat types
const REPEAT_BADGE_LABELS: Record<RepeatType, string> = {
  "straight": "Straight",
  "half-drop": "Half-Drop",
  "free-match": "Free",
  "mural": "Mural",
};

const REPEAT_BADGE_STYLES: Record<RepeatType, string> = {
  "straight": "bg-blue-600/90 text-white",
  "half-drop": "bg-purple-600/90 text-white",
  "free-match": "bg-green-600/90 text-white",
  "mural": "bg-amber-600/90 text-white",
};

interface CatalogPanelProps {
  onSelect: (wallpaper: WallpaperProduct) => void;
  selectedId: string | null;
}

/**
 * Wallpaper catalog browser sidebar.
 * Loads products live from the Shopify Storefront API via /api/shopify/products.
 */
export default function CatalogPanel({ onSelect, selectedId }: CatalogPanelProps) {
  const [search, setSearch] = useState("");
  const [selectedCollection, setSelectedCollection] = useState<string | null>(null);
  const [catalog, setCatalog] = useState<WallpaperProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/shopify/products")
      .then((res) => res.json())
      .then((data) => {
        if (data.error) throw new Error(data.error);
        setCatalog(data as WallpaperProduct[]);
      })
      .catch((err) => setFetchError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let items = catalog;
    if (selectedCollection) {
      items = items.filter((p) => p.collection === selectedCollection);
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.collection?.toLowerCase().includes(q)
      );
    }
    return items;
  }, [catalog, selectedCollection, search]);

  const collections = useMemo(
    () => Array.from(new Set(catalog.map((p) => p.collection).filter(Boolean))) as string[],
    [catalog]
  );

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="p-4 border-b border-gray-200">
        <h2 className="text-lg font-semibold text-gray-800 mb-3">Wallpapers</h2>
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
        {loading ? (
          <div className="grid grid-cols-2 gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-lg overflow-hidden border-2 border-transparent animate-pulse">
                <div className="w-full aspect-square bg-gray-200" />
                <div className="p-1.5 bg-white space-y-1">
                  <div className="h-3 bg-gray-200 rounded w-3/4" />
                  <div className="h-2.5 bg-gray-100 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : fetchError ? (
          <p className="text-center text-red-500 text-sm py-8">
            Failed to load catalog: {fetchError}
          </p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-gray-400 text-sm py-8">
            No wallpapers found
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {filtered.map((product) => (
              <button
                key={product.id}
                onClick={() => onSelect(product)}
                className={`
                  rounded-lg overflow-hidden border-2 transition-all text-left
                  ${selectedId === product.id
                    ? "border-blue-500 shadow-md scale-[1.02]"
                    : "border-transparent hover:border-gray-300"}
                `}
                title={`${product.title} — ${product.collection}`}
              >
                <div className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={product.thumbnailUrl}
                    alt={product.title}
                    className="w-full aspect-square object-cover"
                    loading="lazy"
                  />
                  <span className={`
                    absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[10px] font-semibold
                    leading-none tracking-wide
                    ${REPEAT_BADGE_STYLES[product.patternMetadata.repeatType] ?? "bg-gray-600 text-white"}
                  `}>
                    {REPEAT_BADGE_LABELS[product.patternMetadata.repeatType] ?? product.patternMetadata.repeatType}
                  </span>
                </div>
                <div className="p-1.5 bg-white">
                  <p className="text-xs font-medium text-gray-800 truncate">{product.title}</p>
                  <p className="text-xs text-gray-400 truncate">
                    {product.patternMetadata.repeatWidth}&Prime; × {product.patternMetadata.repeatHeight}&Prime;
                    &nbsp;·&nbsp;{product.patternMetadata.rollWidth}&Prime; roll
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
