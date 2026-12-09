const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const input =
    typeof body === "object" && body !== null
      ? (body as { text?: unknown; context?: unknown; image?: unknown })
      : {};

  if (typeof input.text !== "string" || input.text.trim().length === 0) {
    return Response.json({ error: "Message is empty." }, { status: 400 });
  }

  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/ai/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(authorization ? { Authorization: authorization } : {}),
      },
      body: JSON.stringify({
        text: input.text.trim().slice(0, 500),
        context: input.context ?? {},
        ...(typeof input.image === "string" ? { image: input.image } : {}),
      }),
      cache: "no-store",
    });

    const payload = await response.json().catch(() => ({
      message: "The AI service returned an invalid response.",
    }));

    if (!response.ok) {
      return Response.json(payload, { status: response.status });
    }

    return Response.json(payload);
  } catch {
    return Response.json(
      { error: "The AI service is unavailable. Please try again." },
      { status: 502 }
    );
  }
}

export async function GET(request: Request) {
  const authorization = request.headers.get("authorization");
  try {
    const response = await fetch(`${BACKEND_URL}/ai/history`, {
      headers: authorization ? { Authorization: authorization } : {},
      cache: "no-store",
    });
    const payload = await response.json().catch(() => []);
    return Response.json(payload, { status: response.status });
  } catch {
    return Response.json([], { status: 502 });
  }
}
