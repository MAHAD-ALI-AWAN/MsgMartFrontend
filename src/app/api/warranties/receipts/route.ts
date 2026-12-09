// Passes a receipt photo to the backend, which answers with its address.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/warranties/receipts`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body: await request.text(),
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({ message: "Invalid response." }));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ message: "The photo could not be uploaded." }, { status: 502 });
  }
}
