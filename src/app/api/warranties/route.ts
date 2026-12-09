// Passes warranties to the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

async function forward(request: Request, body?: string) {
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/warranties`, {
      method: request.method,
      headers: { "Content-Type": "application/json", ...(authorization ? { Authorization: authorization } : {}) },
      body,
      cache: "no-store",
    });
    const payload = await response.json().catch(() => ({ message: "Invalid response." }));
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json({ message: "Warranties could not be reached." }, { status: 502 });
  }
}

export const GET = (request: Request) => forward(request);
export const PUT = async (request: Request) => forward(request, await request.text());
