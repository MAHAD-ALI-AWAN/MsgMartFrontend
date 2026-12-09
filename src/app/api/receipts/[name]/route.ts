// Returns an uploaded receipt photo to its signed-in owner.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function GET(request: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-f0-9]{32}\.jpg$/.test(name)) return new Response("Not found.", { status: 404 });
  try {
    const authorization = request.headers.get("authorization");
    const response = await fetch(`${BACKEND_URL}/warranties/receipts/${name}`, {
      headers: authorization ? { Authorization: authorization } : {},
      cache: "no-store",
    });
    if (!response.ok) return new Response("Not found.", { status: response.status });
    return new Response(response.body, {
      headers: { "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, no-store" },
    });
  } catch {
    return new Response("Unavailable.", { status: 502 });
  }
}
