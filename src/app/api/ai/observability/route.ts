const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  const url = new URL(request.url);
  const query = url.searchParams.toString();
  const target = `${BACKEND_URL}/ai/observability${query ? `?${query}` : ""}`;

  try {
    const response = await fetch(target, {
      headers: authorization ? { Authorization: authorization } : {},
      cache: "no-store",
    });

    const payload = await response.json().catch(() => ({
      error: "The observability service returned an invalid response.",
    }));

    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json(
      { error: "Observability service is unavailable. Please try again." },
      { status: 502 }
    );
  }
}
