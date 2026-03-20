/**
 * Load WallpaperProduct[] from a Matrixify-format Shopify export CSV.
 * Only runs server-side (Node.js). Groups rows by Handle and takes the
 * first image (Image Position = "1") per product.
 */
import fs from "fs";
import path from "path";
import type { WallpaperProduct } from "./types";

const CSV_PATH = path.join(process.cwd(), "data", "products.csv");

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.split(/\r?\n/);
  if (lines.length < 2) return [];

  // Parse header row (handle quoted commas)
  const headers = splitCSVRow(lines[0]);
  const rows: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const values = splitCSVRow(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = values[idx] ?? "";
    });
    rows.push(row);
  }
  return rows;
}

function splitCSVRow(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

export function loadProductsFromCSV(): WallpaperProduct[] {
  if (!fs.existsSync(CSV_PATH)) return [];

  const content = fs.readFileSync(CSV_PATH, "utf-8").replace(/^\uFEFF/, ""); // strip BOM
  const rows = parseCSV(content);

  // Group by Handle — only keep rows where Image Position = "1"
  const seen = new Set<string>();
  const products: WallpaperProduct[] = [];

  for (const row of rows) {
    const handle = row["Handle"]?.trim();
    const imagePos = row["Image Position"]?.trim();
    const imageSrc = row["Image Src"]?.trim();
    const title = row["Title"]?.trim();

    if (!handle || !title || imagePos !== "1" || !imageSrc) continue;
    if (seen.has(handle)) continue;
    seen.add(handle);

    // Proxy the image through our server to avoid CORS issues on the canvas
    const proxiedUrl = `/api/proxy-image?url=${encodeURIComponent(imageSrc)}`;

    products.push({
      id: handle,
      title,
      thumbnailUrl: imageSrc,       // direct CDN URL for display
      patternTileUrl: proxiedUrl,   // proxied for canvas compositing
      collection: undefined,
      patternMetadata: {
        repeatType: "straight",
        repeatWidth: 21,
        repeatHeight: 21,           // overridden by image aspect ratio in tiling engine
        rollWidth: 20.5,
      },
    });
  }

  return products;
}
