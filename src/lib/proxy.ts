// One shared way to pass a screen's calls to the backend: only the listed addresses go through.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export type ProxyContext = { params: Promise<{ path: string[] }> };
type Options = {
  /** The backend folder the calls go to, such as "riders". */
  prefix: string;
  /** Which addresses may pass, per method. */
  routes: Record<string, RegExp>;
  /** Addresses whose answer is a picture, passed on as it is. */
  image?: RegExp;
  /** Also pass the visitor's country. */
  country?: boolean;
};

export function makeProxy({ prefix, routes, image, country }: Options) {
  return async function forward(request: Request, { params }: ProxyContext) {
    const path = (await params).path.join("/");
    if (!routes[request.method]?.test(path)) return Response.json({ message: "Not found." }, { status: 404 });
    const authorization = request.headers.get("authorization");
    const from = country ? request.headers.get("x-country") : null;
    try {
      const response = await fetch(`${BACKEND_URL}/${prefix}/${path}`, {
        method: request.method,
        headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}), ...(from ? { "X-Country": from } : {}) },
        body: request.method === "GET" ? undefined : (await request.text()) || undefined,
        cache: "no-store",
      });
      if (request.method === "GET" && image?.test(path) && response.ok) {
        return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
      }
      return Response.json(await response.json().catch(() => ({ message: "Invalid response." })), { status: response.status });
    } catch {
      return Response.json({ message: "The server could not be reached." }, { status: 502 });
    }
  };
}
