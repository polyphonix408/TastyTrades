/** A single wall mask returned by the segmentation endpoint */
export interface WallMask {
  /** Unique identifier for this wall (e.g., "wall_0", "wall_1") */
  id: string;
  /** Label for display (e.g., "Left Wall", "Center Wall") */
  label: string;
  /** Base64-encoded PNG alpha mask */
  maskDataUrl: string;
  /** Bounding box in image coordinates [x, y, width, height] */
  boundingBox: [number, number, number, number];
  /** Corner points of the wall quadrilateral in image coordinates */
  corners: [number, number][];
  /** 3x3 homography matrix mapping flat rectangle -> wall perspective */
  homography: number[][];
}

/** Result from the /api/segment endpoint */
export interface SegmentationResult {
  /** Original image dimensions [width, height] */
  imageSize: [number, number];
  /** Detected wall masks */
  walls: WallMask[];
  /** Depth map as base64-encoded grayscale PNG (optional, from /api/depth) */
  depthMap?: string;
}

/** Pattern repeat types */
export type RepeatType = "straight" | "half-drop" | "free-match" | "mural";

/** Metadata describing how a wallpaper pattern tiles */
export interface PatternMetadata {
  repeatType: RepeatType;
  /** Repeat width in inches */
  repeatWidth: number;
  /** Repeat height in inches */
  repeatHeight: number;
  /** Roll width in inches (standard: 20.5 or 27) */
  rollWidth: number;
}

/** A wallpaper product in the catalog */
export interface WallpaperProduct {
  id: string;
  title: string;
  thumbnailUrl: string;
  patternTileUrl: string;
  patternMetadata: PatternMetadata;
  collection?: string;
  colors?: string[];
  /** Shopify product ID (for add-to-cart) */
  shopifyProductId?: string;
}

/** Request body for the /api/composite endpoint */
export interface CompositeRequest {
  /** Original room photo as base64 */
  image: string;
  /** Original image dimensions [width, height] */
  imageSize: [number, number];
  /** Wall selections: wall ID -> wallpaper pattern tile URL */
  wallSelections: Record<string, string>;
  /** Wall masks and homography data */
  walls: WallMask[];
  /** Pattern metadata per wall */
  patternMetadata: Record<string, PatternMetadata>;
}

/** Result from the /api/composite endpoint */
export interface CompositeResult {
  /** Composited image as base64-encoded JPEG */
  imageDataUrl: string;
  /** Processing time in milliseconds */
  processingTimeMs: number;
}

/** Application state for the visualizer */
export interface VisualizerState {
  /** Current step in the workflow */
  step: "upload" | "segmenting" | "selecting" | "previewing";
  /** Original uploaded room photo (data URL) */
  originalImage: string | null;
  /** Segmentation result */
  segmentation: SegmentationResult | null;
  /** Currently selected wall IDs */
  selectedWalls: Set<string>;
  /** Currently selected wallpaper */
  selectedWallpaper: WallpaperProduct | null;
  /** Composited result image */
  compositeImage: string | null;
  /** Error message, if any */
  error: string | null;
}
