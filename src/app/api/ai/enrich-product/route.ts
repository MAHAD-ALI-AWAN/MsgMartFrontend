const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const input =
    typeof body === "object" && body !== null
      ? (body as { sourceUrl?: unknown; productName?: unknown })
      : {};

  if (typeof input.sourceUrl !== "string" || input.sourceUrl.trim().length === 0) {
    return Response.json({ error: "sourceUrl is required." }, { status: 400 });
  }

  try {
    const response = await fetch(`${BACKEND_URL}/ai/enrich-product`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({
        sourceUrl: input.sourceUrl.trim(),
        productName:
          typeof input.productName === "string" && input.productName.trim()
            ? input.productName.trim().slice(0, 200)
            : undefined,
      }),
      cache: "no-store",
    });

    const payload = await response.json().catch(() => ({
      error: "The source enrichment service returned an invalid response.",
    }));

    if (!response.ok) return Response.json(payload, { status: response.status });
    return Response.json(payload);
  } catch {
    return Response.json(
      { error: "Source enrichment service is unavailable. Please try again." },
      { status: 502 }
    );
  }
}
