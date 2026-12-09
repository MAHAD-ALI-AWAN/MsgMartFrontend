// Passes the app's click log to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/track/clicks`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: (await request.text()).slice(0, 50_000),
      cache: "no-store",
    });
    return Response.json(await response.json().catch(() => ({})), { status: response.status });
  } catch {
    return Response.json({ message: "Not saved." }, { status: 502 });
  }
}
