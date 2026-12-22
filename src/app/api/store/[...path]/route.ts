// Passes the store's catalogue and orders to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const GROUP = "groups\\/[a-f0-9]{32}\\/";
const REELS: Record<string, RegExp> = {
  GET: /^reels(\/(mine|blocked|products|earnings|\d+\/(comments|insights)|creators\/\d+))?$/,
  POST: /^reels(\/\d+\/(like|comments|view|watched|report|product-click))?$/,
  PUT: /^reels\/creators\/\d+\/(follow|block)$/,
  DELETE: /^reels\/(\d+(\/like)?|comments\/\d+)$/,
};
const LIVE: Record<string, RegExp> = {
  GET: /^live(\/(products|\d+))?$/,
  POST: /^live(\/\d+\/(join|comments|hearts|end))?$/,
  PUT: /^live\/\d+\/product$/,
};
const ROUTES: Record<string, RegExp> = {
  GET: new RegExp(`^(catalog|premium|delivery-cities|refund-account|search|shops(\\/(following|unread|\\d+\\/messages))?|orders|restock|products\\/\\d+\\/reviews|orders\\/\\d+\\/(unboxing|packing-video)|${GROUP}(cart|committee))$`),
  POST: new RegExp(`^(assistant(\\/stream)?|guide|cart\\/shops|premium(\\/check)?|coupon|card-fee|reports|shops\\/\\d+\\/messages|orders(\\/\\d+\\/(cancel|unboxing|video-tag|return|pay(\\/check)?))?|products\\/\\d+\\/(reviews|restock)|${GROUP}(items|order|committee(\\/paid)?))$`),
  PUT: /^(shops\/\d+\/follow|refund-account)$/,
  DELETE: new RegExp(`^(products\\/\\d+\\/reviews|orders\\/\\d+\\/unboxing|${GROUP}committee)$`),
};

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context) {
  const path = (await params).path.join("/");
  if (![ROUTES, REELS, LIVE].some((routes) => routes[request.method]?.test(path))) return Response.json({ message: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  // A parcel video travels as it is; everything else is JSON.
  const video = /^orders\/\d+\/(unboxing|packing-video)$/.test(path) || (path === "reels" && request.method === "POST");
  try {
    // Only the catalogue takes a query: which shop.
    // The search box sends its words, kept to letters, digits and spaces.
    const query = new URL(request.url).searchParams;
    const search = REELS[request.method]?.test(path) || LIVE[request.method]?.test(path) ? new URL(request.url).search : path === "catalog" ? new URL(request.url).search.replace(/[^?=&a-z0-9]/gi, "") : path === "search" ? `?q=${encodeURIComponent((query.get("q") ?? "").replace(/[^\p{L}\p{N} ]/gu, " ").slice(0, 80))}` : "";
    const response = await fetch(`${BACKEND_URL}/store/${path}${search}`, {
      method: request.method,
      headers: { "Content-Type": (video && request.headers.get("content-type")) || "application/json", ...(request.headers.get("x-video-tag") ? { "X-Video-Tag": request.headers.get("x-video-tag")! } : {}), ...(authorization ? { Authorization: authorization } : {}), ...(request.headers.get("x-country") ? { "X-Country": request.headers.get("x-country")! } : {}) },
      body: request.method === "PUT" ? (await request.text()) || undefined : request.method !== "POST" ? undefined : video ? await request.arrayBuffer() : (await request.text()) || undefined,
      cache: "no-store",
    });
    if (video && request.method === "GET" && response.ok) {
      return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "video/mp4", "X-Content-Type-Options": "nosniff" } });
    }
    // The assistant's words, passed on as they arrive.
    if (response.ok && response.headers.get("content-type")?.startsWith("text/event-stream")) {
      return new Response(response.body, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
    }
    const payload = await response.json().catch(() => ({ message: "Invalid response." }));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ message: "The store could not be reached." }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
