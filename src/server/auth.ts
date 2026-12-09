// For the routes answered here rather than by the backend.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

/** A refusal to send back, or null when the caller is signed in. */
export async function refuseSignedOut(request: Request): Promise<Response | null> {
  const authorization = request.headers.get("authorization");
  if (authorization) {
    try {
      const response = await fetch(`${BACKEND_URL}/auth/me`, { headers: { Authorization: authorization }, cache: "no-store" });
      if (response.ok) return null;
    } catch {
      return Response.json({ error: "Sign-in could not be checked." }, { status: 502 });
    }
  }
  return Response.json({ error: "Please sign in." }, { status: 401 });
}
