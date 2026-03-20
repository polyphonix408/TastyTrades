import { NextResponse } from "next/server";
import { fetchShopifyProducts } from "@/lib/shopify";
import { loadProductsFromCSV } from "@/lib/csvProducts";
import DEMO_PRODUCTS from "@/lib/demoProducts";

/**
 * GET /api/shopify/products
 * Priority:
 *   1. CSV export (frontend/data/products.csv) — local Matrixify export
 *   2. Shopify Storefront API — live catalog
 *   3. Demo products — fallback for development
 */
export async function GET() {
  // 1. CSV takes priority if the file exists
  const csvProducts = loadProductsFromCSV();
  if (csvProducts.length > 0) {
    return NextResponse.json(csvProducts);
  }

  // 2. Try Shopify API
  try {
    const products = await fetchShopifyProducts();
    return NextResponse.json(products);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.warn(`Shopify API unavailable (${message}), serving demo products`);
    return NextResponse.json(DEMO_PRODUCTS);
  }
}
