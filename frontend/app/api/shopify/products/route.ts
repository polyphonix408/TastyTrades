import { NextResponse } from "next/server";
import { fetchShopifyProducts } from "@/lib/shopify";

/**
 * GET /api/shopify/products
 * Server-side only — Shopify Storefront token never reaches the browser.
 * Returns WallpaperProduct[] mapped from live Shopify product catalog.
 */
export async function GET() {
  try {
    const products = await fetchShopifyProducts();
    return NextResponse.json(products);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
