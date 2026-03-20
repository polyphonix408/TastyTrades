/**
 * Demo room images for the "Try a demo room" gallery (UI-002).
 *
 * Each room is a simple SVG illustration showing a corner-view room:
 * floor + two walls meeting at a corner. Different color schemes to
 * make it easy to pick a variety of rooms without needing real photos.
 *
 * All images are generated as SVG data URLs — no network requests needed.
 */

export interface DemoRoom {
  id: string;
  label: string;
  /** SVG data URL for the thumbnail and the "uploaded" image */
  dataUrl: string;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

/**
 * Generate a simple isometric-style room corner SVG.
 * Parameters control wall colors, floor color, and accent color.
 */
function makeRoomSvg(
  wallLeft: string,
  wallRight: string,
  floor: string,
  accent: string,
  label: string,
): string {
  // 400×300 viewport — simple parallelogram walls + floor
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300">
  <!-- Sky / ceiling background -->
  <rect width="400" height="300" fill="#dce8f0"/>

  <!-- Left wall (faces viewer, angled left) -->
  <polygon points="0,0 200,60 200,260 0,300" fill="${wallLeft}"/>

  <!-- Right wall (faces viewer, angled right) -->
  <polygon points="200,60 400,0 400,300 200,260" fill="${wallRight}"/>

  <!-- Floor -->
  <polygon points="0,300 200,260 400,300" fill="${floor}"/>

  <!-- Corner crease line -->
  <line x1="200" y1="60" x2="200" y2="260" stroke="${accent}" stroke-width="2" opacity="0.4"/>

  <!-- Ceiling crease lines -->
  <line x1="0" y1="0" x2="200" y2="60" stroke="${accent}" stroke-width="1.5" opacity="0.3"/>
  <line x1="200" y1="60" x2="400" y2="0" stroke="${accent}" stroke-width="1.5" opacity="0.3"/>

  <!-- Simple baseboard on left wall -->
  <polygon points="0,285 200,248 200,260 0,300" fill="${accent}" opacity="0.15"/>
  <!-- Simple baseboard on right wall -->
  <polygon points="200,248 400,285 400,300 200,260" fill="${accent}" opacity="0.15"/>

  <!-- Label -->
  <rect x="120" y="130" width="160" height="28" rx="4" fill="rgba(0,0,0,0.45)"/>
  <text x="200" y="149" font-family="system-ui,sans-serif" font-size="13" font-weight="bold"
    fill="white" text-anchor="middle">${label}</text>
</svg>`;
}

const DEMO_ROOMS: DemoRoom[] = [
  {
    id: "demo-1",
    label: "Modern White",
    dataUrl: svgToDataUrl(makeRoomSvg("#f0ede8", "#e8e4de", "#d4c9b8", "#8a8078", "Modern White")),
  },
  {
    id: "demo-2",
    label: "Sage Living Room",
    dataUrl: svgToDataUrl(makeRoomSvg("#c8d8c4", "#b8cbb4", "#9aaa88", "#506848", "Sage Living Room")),
  },
  {
    id: "demo-3",
    label: "Navy Study",
    dataUrl: svgToDataUrl(makeRoomSvg("#2c3e6b", "#233058", "#1a2444", "#8ea8d0", "Navy Study")),
  },
  {
    id: "demo-4",
    label: "Warm Terracotta",
    dataUrl: svgToDataUrl(makeRoomSvg("#d4896a", "#c4795a", "#a85f40", "#f0c8a8", "Warm Terracotta")),
  },
  {
    id: "demo-5",
    label: "Dusty Blush",
    dataUrl: svgToDataUrl(makeRoomSvg("#e8c4b8", "#ddb4a8", "#c89880", "#a07060", "Dusty Blush")),
  },
  {
    id: "demo-6",
    label: "Charcoal Loft",
    dataUrl: svgToDataUrl(makeRoomSvg("#4a4a4a", "#3a3a3a", "#2a2a2a", "#a0a0a0", "Charcoal Loft")),
  },
];

export default DEMO_ROOMS;
