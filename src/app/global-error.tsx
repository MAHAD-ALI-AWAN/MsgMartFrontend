"use client";

// The last resort, for a break in the page's frame itself. It brings its own page and plain
// styles, because nothing else of the app may be working.
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  const detail = error instanceof Error ? error.message : String(error ?? "");
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: 24, textAlign: "center", background: "#0d1326", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        <h1 style={{ fontSize: 18, margin: 0 }}>Something went wrong</h1>
        <p style={{ fontSize: 14, margin: 0, color: "#b4bbd0", maxWidth: 320 }}>Your data is safe. Try again.</p>
        {detail && <p style={{ fontSize: 11, margin: 0, color: "#8b93ab", fontFamily: "monospace", maxWidth: 320, wordBreak: "break-word" }}>{detail.slice(0, 200)}</p>}
        <button type="button" onClick={() => retry()} style={{ padding: "10px 20px", borderRadius: 999, border: 0, background: "#6d4fe6", color: "#fff", fontSize: 14 }}>
          Try again
        </button>
      </body>
    </html>
  );
}
