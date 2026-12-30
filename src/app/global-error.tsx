"use client";

export default function GlobalError({
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          background: "#faf7f2",
          color: "#2b2420",
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ maxWidth: 420, margin: "0 auto", padding: "64px 16px" }}>
          <h1 style={{ fontSize: 28, margin: 0 }}>This page could not be shown</h1>
          <p style={{ marginTop: 12, lineHeight: 1.5 }}>
            Something went wrong while opening this page. You can try again, or
            go to Members Only Sign In.
          </p>
          <div style={{ display: "flex", gap: 12, marginTop: 28, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => retry()}
              style={{
                background: "#b8792f",
                color: "#fff",
                border: 0,
                borderRadius: 6,
                padding: "8px 16px",
              }}
            >
              Try again
            </button>
            <a href="/sign-in" style={{ color: "#b8792f", padding: "8px 0" }}>
              Members Only Sign In
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
