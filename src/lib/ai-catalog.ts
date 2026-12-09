"use client";

import { useEffect, useState } from "react";
import type { ProductDetail } from "@/data/product-details";
import { apiClient } from "@/lib/api";
import { useSession } from "@/lib/session";

interface Row {
  id: string;
  category: string;
  detail: Omit<ProductDetail, "id" | "category"> | null;
}

/** Asked for once a visit; every card shares the answer. */
let loading: Promise<Map<string, ProductDetail>> | undefined;

function load(token: string) {
  loading ??= apiClient
    .get<{ products: Row[] }>("/ai/catalog", token)
    .then(({ products }) => new Map(products.flatMap(({ id, category, detail }) => (detail ? [[id, { ...detail, id, category }] as const] : []))))
    .catch((error: unknown) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

/** The saved details of a catalog product; undefined for anything else. */
export function useProductDetail(productId?: string): ProductDetail | undefined {
  const token = useSession()?.accessToken;
  const [found, setFound] = useState<ProductDetail>();
  useEffect(() => {
    if (!productId || !token) return;
    let wanted = true;
    load(token).then(
      (details) => wanted && setFound(details.get(productId)),
      () => {},
    );
    return () => {
      wanted = false;
    };
  }, [productId, token]);
  return found && found.id === productId ? found : undefined;
}
