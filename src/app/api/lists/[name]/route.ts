// Passes the account's lists to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const NAMES = ["wishlist", "saved", "alerts", "orders", "notifications", "locked-deals", "prefs", "store-cart", "store-favs"];

type Context = { params: Promise<{ name: string }> };

async function forward(request: Request, { params }: Context) {
  const { name } = await params;
  if (!NAMES.includes(name)) return Response.json({ message: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/lists/${name}`, {
      method: request.method,
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: request.method === "PUT" ? await request.text() : undefined,
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({ message: "Invalid response." }));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ message: "Your lists could not be reached." }, { status: 502 });
  }
}

export { forward as GET, forward as PUT };
