// Passes a group's @mart call to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/ai/group`, {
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
