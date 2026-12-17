// Passes the help center's calls to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const ROUTES: Record<string, RegExp> = { GET: /^(cases|cases\/\d+\/photo)$/, POST: /^cases$/ };

type Context = { params: Promise<{ path: string[] }> };

async function forward(request: Request, { params }: Context) {
  const path = (await params).path.join("/");
  if (!ROUTES[request.method]?.test(path)) return Response.json({ message: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/support/${path}`, {
      method: request.method,
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: request.method === "GET" ? undefined : (await request.text()) || undefined,
      cache: "no-store",
    });
    if (request.method === "GET" && path.endsWith("/photo") && response.ok) {
      return new Response(response.body, { headers: { "Content-Type": response.headers.get("content-type") ?? "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" } });
    }
    return Response.json(await response.json().catch(() => ({ message: "Invalid response." })), { status: response.status });
  } catch {
    return Response.json({ message: "The server could not be reached." }, { status: 502 });
  }
}

export { forward as GET, forward as POST };
