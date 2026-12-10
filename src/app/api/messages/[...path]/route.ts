// Passes messaging calls to the backend. Bodies hold only public keys and ciphertext.
const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
const PATHS =
  /^(me|lookup|keys-upload|keys-query|keys-claim|send|inbox|wait|ack|blocked|devices\/[A-Za-z0-9]{8,64}|backup|backup-info|contacts\/\d+|presence\/\d+|media\/(\d+|[a-f0-9]{32})|media-group\/[a-f0-9]{32}|media-status|profile|profiles|privacy|notify-key|notify-keys\/\d+|groups(\/[a-f0-9]{32})?)$/;

async function forward(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const path = (await params).path.join("/");
  if (!PATHS.test(path)) return Response.json({ message: "Not found." }, { status: 404 });
  const headers = new Headers();
  for (const name of ["authorization", "content-type"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const response = await fetch(`${BACKEND_URL}/messages/${path}${new URL(request.url).search}`, {
      method: request.method,
      headers,
      body: request.method === "GET" || request.method === "DELETE" ? undefined : await request.arrayBuffer(),
      cache: "no-store",
      // Stop waiting on the backend when the browser gives up.
      signal: request.signal,
    });
    return new Response(response.body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return Response.json({ message: "Messaging is unavailable." }, { status: 502 });
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as DELETE };
