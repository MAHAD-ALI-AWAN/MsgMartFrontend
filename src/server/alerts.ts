// Runs in the server build and, in the phone app, in the app itself.
import { refuseSignedOut } from "@/server/auth";
import { analyzeListings, totalCost } from "@/lib/price-compare";
import { readCatalog } from "@/server/catalog";
import { getListings } from "@/server/market";
import { parseAlert, parseList } from "@/server/validate";

export async function checkAlerts(request: Request) {
  const refused = await refuseSignedOut(request);
  if (refused) return refused;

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

  const catalog = await readCatalog(request);
  if (!catalog) {
    return Response.json({ error: "Products could not be loaded." }, { status: 502 });
  }

  const triggered = (
    await Promise.all(
      alerts.map(async (alert) => {
        const item = catalog.products.find((product) => product.id === alert.productId);
        if (!item) return null;
        const market = await getListings(item, catalog.sellers);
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
