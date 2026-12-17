// The phone app has no Next.js server, so the app's own "/api/..." calls go to the
// backend directly. Switched on by NEXT_PUBLIC_DIRECT_API=1 at build time.
import { getCountry } from "@/lib/country";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

/** Where an "/api/..." call really goes, or null when it is answered in the app. */
export function backendPath(path: string, method: string): string | null {
  const [pathname, query = ""] = path.split("?");
  const rest = pathname.replace(/^\/api\//, "");
  const suffix = query ? `?${query}` : "";
  const prefixed = /^(store|seller|messages|push|lists|goals|gifs|riders|support)(\/|$)/.test(rest);
  let target: string | null = null;
  if (prefixed) target = rest;
  else if (rest === "ai") target = method === "GET" ? "ai/history" : "ai/chat";
  else if (rest.startsWith("ai/")) target = rest;
  else if (rest === "warranties" || rest === "warranties/receipts") target = rest;
  else if (rest.startsWith("receipts/")) target = `warranties/${rest}`;
  else if (rest === "track") target = "track/clicks";
  return target ? `${API_URL}/${target}${suffix}` : null;
}

export function installDirectApi() {
  if (typeof window === "undefined" || process.env.NEXT_PUBLIC_DIRECT_API !== "1") return;
  const w = window as unknown as { __directApi?: boolean };
  if (w.__directApi) return;
  w.__directApi = true;
  const original = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input instanceof Request ? input.url : "";
    if (!url.startsWith("/api/")) return original(input, init);
    const method = (init?.method ?? (input instanceof Request ? input.method : "GET")).toUpperCase();
    // These two work out their answer from the catalogue, so they run here.
    if (url === "/api/orders" || url === "/api/alerts/check") {
      const request = new Request(`${API_URL}${url}`, init);
      const { placeOrder } = await import("@/server/orders");
      const { checkAlerts } = await import("@/server/alerts");
      return url === "/api/orders" ? placeOrder(request) : checkAlerts(request);
    }
    const target = backendPath(url, method);
    if (!target) return Response.json({ message: "Not found." }, { status: 404 });
    // Which country the person is in travels with every call: shops, prices and money follow it.
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    headers.set("X-Country", getCountry().code);
    return original(target, { ...init, headers });
  };
}

installDirectApi();
