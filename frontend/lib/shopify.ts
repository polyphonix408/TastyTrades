import type { WallpaperProduct, RepeatType } from "./types";

const SHOPIFY_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const STOREFRONT_TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN;
const API_VERSION = "2024-01";

const PRODUCTS_QUERY = `
  query Products($first: Int!) {
    products(first: $first) {
      edges {
        node {
          id
          title
          handle
          tags
          images(first: 2) {
            edges {
              node {
                url
                altText
              }
            }
          }
          collections(first: 1) {
            edges {
              node {
                title
              }
            }
          }
        }
      }
    }
  }
`;

interface ShopifyImage {
  url: string;
  altText: string | null;
}

interface ShopifyProduct {
  id: string;
  title: string;
  handle: string;
  tags: string[];
  images: { edges: { node: ShopifyImage }[] };
  collections: { edges: { node: { title: string } }[] };
}

interface ShopifyProductsResponse {
  products: { edges: { node: ShopifyProduct }[] };
}

function inferRepeatType(tags: string[]): RepeatType {
  const lower = tags.map((t) => t.toLowerCase());
  if (lower.some((t) => t.includes("half-drop") || t.includes("half drop"))) return "half-drop";
  if (lower.some((t) => t.includes("straight"))) return "straight";
  if (lower.some((t) => t.includes("free-match") || t.includes("free match"))) return "free-match";
  if (lower.some((t) => t === "mural")) return "mural";
  return "straight"; // all standard patterns use straight (full-drop) tiling
}

function inferRepeatDimension(tags: string[], key: "width" | "height", fallback: number): number {
  for (const tag of tags) {
    const match = tag.match(new RegExp(`repeat-${key}[:\\-]?(\\d+(?:\\.\\d+)?)`, "i"));
    if (match) return parseFloat(match[1]);
  }
  return fallback;
}

export async function fetchShopifyProducts(): Promise<WallpaperProduct[]> {
  if (!SHOPIFY_DOMAIN || !STOREFRONT_TOKEN) {
    throw new Error("Shopify env vars not configured (SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_TOKEN)");
  }

  const res = await fetch(
    `https://${SHOPIFY_DOMAIN}/api/${API_VERSION}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": STOREFRONT_TOKEN,
      },
      body: JSON.stringify({ query: PRODUCTS_QUERY, variables: { first: 100 } }),
      next: { revalidate: 300 }, // cache 5 min
    }
  );

  if (!res.ok) throw new Error(`Shopify API returned ${res.status}`);

  const json = await res.json();
  if (json.errors) throw new Error(json.errors[0].message);

  const data = json.data as ShopifyProductsResponse;

  return data.products.edges.map(({ node }) => {
    const images = node.images.edges.map((e) => e.node);
    const rawUrl = images[0]?.url ?? "";
    const collection = node.collections.edges[0]?.node.title;
    const repeatType = inferRepeatType(node.tags);
    const repeatWidth = inferRepeatDimension(node.tags, "width", 21);
    const repeatHeight = inferRepeatDimension(node.tags, "height", 21);

    return {
      id: node.handle,
      title: node.title,
      // Thumbnail: load directly from Shopify CDN (display only)
      thumbnailUrl: rawUrl,
      // Pattern tile: proxied through our server so canvas.toDataURL() doesn't throw
      // a cross-origin security error when compositing
      patternTileUrl: rawUrl ? `/api/proxy-image?url=${encodeURIComponent(rawUrl)}` : "",
      collection,
      patternMetadata: {
        repeatType,
        repeatWidth,
        repeatHeight,
        rollWidth: 20.5,
      },
    };
  });
}
