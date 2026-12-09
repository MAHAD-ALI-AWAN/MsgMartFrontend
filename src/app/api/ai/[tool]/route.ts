// Passes the small AI tools to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const TOOLS = ["shield", "deal", "pick", "transcribe", "sell", "gift", "rates"];

export async function POST(request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const { tool } = await params;
  if (!TOOLS.includes(tool)) return Response.json({ message: "Not found." }, { status: 404 });
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/ai/${tool}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: await request.text(),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({ message: "The AI service returned an invalid response." }));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ message: "The AI service is unavailable." }, { status: 502 });
  }
}
