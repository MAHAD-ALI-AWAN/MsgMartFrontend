import type { CatalogItem, SellerProfile } from "@/data/catalog";

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export interface AiCatalog {
  products: CatalogItem[];
  sellers: SellerProfile[];
}

/** The demo products and sellers kept in the database, read as the caller. */
export async function readCatalog(request: Request): Promise<AiCatalog | null> {
  try {
    const response = await fetch(`${BACKEND_URL}/ai/catalog`, {
      headers: { Authorization: request.headers.get("authorization") ?? "" },
      cache: "no-store",
    });
    return response.ok ? ((await response.json()) as AiCatalog) : null;
  } catch {
    return null;
  }
}
