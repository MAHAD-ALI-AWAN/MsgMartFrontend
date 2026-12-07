const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const ACTIONS = ["key", "subscribe", "alerts"];

async function forward(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!ACTIONS.includes(action)) return Response.json({ error: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/push/${action}`, {
      method: request.method,
      headers: {
        "Content-Type": "application/json",
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: request.method === "GET" ? undefined : await request.text(),
      cache: "no-store",
    });
    return Response.json(await response.json(), { status: response.status });
  } catch {
    return Response.json({ error: "Notifications are unavailable." }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
