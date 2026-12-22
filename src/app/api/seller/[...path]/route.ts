// Passes the seller console's calls to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const ROUTES: Record<string, RegExp> = {
  GET: /^(ads|insights|money|creator-share|reels|shop|stats|score|products|orders|returns|coupons|reviews|demand|payments|statements|settlements|settlements\/\d+\/receipt|money\/\d+\/receipt|messages(\/\d+)?|orders\/\d+\/(unboxing|packing-video)|video-tags\/MM-[A-Z0-9]{4}-[A-Z0-9]{4})$/,
  POST: /^(ads|ads\/wallet(\/(check|refund))?|money\/\d+\/received|money\/confirm|orders\/\d+\/(video-tag|packing-video)|reels|products(\/\d+\/image)?|settlements(\/\d+\/receipt)?|ai\/(product|tips)|returns\/check|reviews\/\d+\/draft|messages\/\d+)$/,
  DELETE: /^(reels\/\d+|products\/\d+\/image|coupons\/[A-Z0-9]{3,20})$/,
  PUT: /^(ads\/\d+|payout|location|creator-share|shop|look|discount|coupons|products\/\d+|orders\/\d+|returns\/\d+|reviews\/\d+\/reply)$/,
};

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context) {
  const path = (await params).path.join("/");
  if (!ROUTES[request.method]?.test(path)) return Response.json({ message: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  const photo = request.method === "POST" && (path === "reels" || path.endsWith("/packing-video") || path.endsWith("/image") || path.endsWith("/receipt"));
  try {
    const response = await fetch(`${BACKEND_URL}/seller/${path}${new URL(request.url).search}`, {
      method: request.method,
      headers: { "Content-Type": photo ? (request.headers.get("content-type") ?? "application/octet-stream") : "application/json", ...(request.headers.get("x-video-tag") ? { "X-Video-Tag": request.headers.get("x-video-tag")! } : {}), ...(authorization ? { Authorization: authorization } : {}), ...(request.headers.get("x-country") ? { "X-Country": request.headers.get("x-country")! } : {}) },
      // A photo goes on as bytes; everything else is JSON.
      body: request.method === "GET" || request.method === "DELETE" ? undefined : photo ? await request.arrayBuffer() : (await request.text()) || undefined,
      cache: "no-store",
    });
    if ((path.endsWith("/unboxing") || (path.endsWith("/packing-video") && request.method === "GET")) && response.ok) {
      return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "video/mp4", "X-Content-Type-Options": "nosniff" } });
    }
    if (request.method === "GET" && path.endsWith("/receipt") && response.ok) {
      return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
    }
    return Response.json(await response.json().catch(() => ({ message: "Invalid response." })), { status: response.status });
  } catch {
    return Response.json({ message: "The store could not be reached." }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
