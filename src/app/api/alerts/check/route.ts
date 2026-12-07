import { findCatalogItem } from "@/data/catalog";
import { analyzeListings, totalCost } from "@/lib/price-compare";
import { getListings } from "@/server/market";
import { parseAlert, parseList } from "@/server/validate";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  const alerts = parseList(
    (body as { alerts?: unknown } | null)?.alerts,
    parseAlert
  );

  const triggered = (
    await Promise.all(
      alerts.map(async (alert) => {
        const item = findCatalogItem(alert.productId);
        if (!item) return null;
        const market = await getListings(item);
        const lowest = analyzeListings(market.listings).lowest;
        const current = totalCost(lowest);
        if (current > alert.targetPrice) return null;
        return {
          alertId: alert.id,
          productId: item.id,
          productName: item.name,
          targetPrice: alert.targetPrice,
          currentPrice: current,
          seller: lowest.seller,
        };
      })
    )
  ).filter((entry) => entry !== null);

  return Response.json({ triggered });
}
