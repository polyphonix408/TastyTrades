/**
 * Demo wallpaper products — used as fallback when Shopify API is unavailable.
 * Pattern tiles are inline SVG data URLs so no network requests are needed.
 */
import type { WallpaperProduct } from "./types";

function svgTile(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

// Simple tiling SVG patterns — each is designed to tile seamlessly
const TILES = {
  stripes: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
    <rect width="80" height="80" fill="#f5f0e8"/>
    <rect x="0"  width="20" height="80" fill="#c8b89a" opacity="0.5"/>
    <rect x="40" width="20" height="80" fill="#c8b89a" opacity="0.5"/>
  </svg>`),

  damask: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="120">
    <rect width="100" height="120" fill="#f0ebe0"/>
    <ellipse cx="50" cy="60" rx="20" ry="30" fill="none" stroke="#b8a880" stroke-width="2"/>
    <ellipse cx="50" cy="60" rx="10" ry="16" fill="#b8a880" opacity="0.3"/>
    <circle cx="50" cy="30" r="6" fill="#b8a880" opacity="0.4"/>
    <circle cx="50" cy="90" r="6" fill="#b8a880" opacity="0.4"/>
    <circle cx="20" cy="60" r="6" fill="#b8a880" opacity="0.4"/>
    <circle cx="80" cy="60" r="6" fill="#b8a880" opacity="0.4"/>
  </svg>`),

  geometric: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
    <rect width="80" height="80" fill="#e8eff5"/>
    <polygon points="40,5 75,25 75,55 40,75 5,55 5,25" fill="none" stroke="#7aa8c8" stroke-width="2"/>
    <polygon points="40,20 60,30 60,50 40,60 20,50 20,30" fill="#7aa8c8" opacity="0.15"/>
  </svg>`),

  floral: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
    <rect width="100" height="100" fill="#f5f0f5"/>
    <circle cx="50" cy="50" r="12" fill="#d4a0c0" opacity="0.6"/>
    <ellipse cx="50" cy="28" rx="7" ry="12" fill="#d4a0c0" opacity="0.5"/>
    <ellipse cx="50" cy="72" rx="7" ry="12" fill="#d4a0c0" opacity="0.5"/>
    <ellipse cx="28" cy="50" rx="12" ry="7" fill="#d4a0c0" opacity="0.5"/>
    <ellipse cx="72" cy="50" rx="12" ry="7" fill="#d4a0c0" opacity="0.5"/>
    <circle cx="50" cy="50" r="5" fill="#c07898"/>
    <circle cx="10" cy="10" r="4" fill="#d4a0c0" opacity="0.3"/>
    <circle cx="90" cy="10" r="4" fill="#d4a0c0" opacity="0.3"/>
    <circle cx="10" cy="90" r="4" fill="#d4a0c0" opacity="0.3"/>
    <circle cx="90" cy="90" r="4" fill="#d4a0c0" opacity="0.3"/>
  </svg>`),

  herringbone: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
    <rect width="80" height="80" fill="#ede8e0"/>
    <g fill="#b0a090" opacity="0.6">
      <polygon points="0,0 20,0 40,20 20,20"/>
      <polygon points="20,20 40,20 40,40 20,40"/>
      <polygon points="40,0 60,0 80,20 60,20"/>
      <polygon points="60,20 80,20 80,40 60,40"/>
      <polygon points="0,40 20,40 40,60 20,60"/>
      <polygon points="20,60 40,60 40,80 20,80"/>
      <polygon points="40,40 60,40 80,60 60,60"/>
      <polygon points="60,60 80,60 80,80 60,80"/>
    </g>
  </svg>`),

  botanical: svgTile(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="140">
    <rect width="120" height="140" fill="#eef4ee"/>
    <line x1="60" y1="10" x2="60" y2="130" stroke="#5a8a5a" stroke-width="2" opacity="0.5"/>
    <ellipse cx="45" cy="45" rx="22" ry="12" fill="#6aaa6a" opacity="0.4" transform="rotate(-30 45 45)"/>
    <ellipse cx="75" cy="70" rx="22" ry="12" fill="#5a9a5a" opacity="0.4" transform="rotate(30 75 70)"/>
    <ellipse cx="42" cy="95" rx="20" ry="11" fill="#6aaa6a" opacity="0.4" transform="rotate(-20 42 95)"/>
    <ellipse cx="78" cy="115" rx="18" ry="10" fill="#5a9a5a" opacity="0.4" transform="rotate(25 78 115)"/>
    <circle cx="60" cy="30" r="5" fill="#cc7755" opacity="0.6"/>
    <circle cx="60" cy="85" r="4" fill="#cc7755" opacity="0.5"/>
  </svg>`),
};

const DEMO_PRODUCTS: WallpaperProduct[] = [
  {
    id: "demo-stripes",
    title: "Classic Linen Stripe",
    thumbnailUrl: TILES.stripes,
    patternTileUrl: TILES.stripes,
    collection: "Textured",
    patternMetadata: { repeatType: "straight", repeatWidth: 20, repeatHeight: 20, rollWidth: 20.5 },
  },
  {
    id: "demo-damask",
    title: "Antique Damask",
    thumbnailUrl: TILES.damask,
    patternTileUrl: TILES.damask,
    collection: "Damask & Baroque",
    patternMetadata: { repeatType: "straight", repeatWidth: 21, repeatHeight: 25.2, rollWidth: 20.5 },
  },
  {
    id: "demo-geometric",
    title: "Modern Hex Lattice",
    thumbnailUrl: TILES.geometric,
    patternTileUrl: TILES.geometric,
    collection: "Geometric & Abstract",
    patternMetadata: { repeatType: "straight", repeatWidth: 18, repeatHeight: 18, rollWidth: 20.5 },
  },
  {
    id: "demo-floral",
    title: "Blush Bloom",
    thumbnailUrl: TILES.floral,
    patternTileUrl: TILES.floral,
    collection: "Floral & Botanical",
    patternMetadata: { repeatType: "straight", repeatWidth: 21, repeatHeight: 21, rollWidth: 20.5 },
  },
  {
    id: "demo-herringbone",
    title: "Natural Herringbone",
    thumbnailUrl: TILES.herringbone,
    patternTileUrl: TILES.herringbone,
    collection: "Textured",
    patternMetadata: { repeatType: "straight", repeatWidth: 16, repeatHeight: 16, rollWidth: 20.5 },
  },
  {
    id: "demo-botanical",
    title: "Sage Botanical",
    thumbnailUrl: TILES.botanical,
    patternTileUrl: TILES.botanical,
    collection: "Floral & Botanical",
    patternMetadata: { repeatType: "straight", repeatWidth: 24, repeatHeight: 28, rollWidth: 20.5 },
  },
];

export default DEMO_PRODUCTS;
