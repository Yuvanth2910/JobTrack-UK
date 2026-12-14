"use client";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
  retry?: () => void;
}

export default function GlobalError({
  reset,
  retry,
}: GlobalErrorProps) {
  return (
    <html lang="en">
      <head>
        <title>Unexpected error | JobTrack UK</title>
      </head>

      <body
        style={{
          margin: 0,
          fontFamily: "Arial, Helvetica, sans-serif",
          backgroundColor: "#f8fafc",
          color: "#0f172a",
        }}
      >
        <main
          style={{
            minHeight: "100dvh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px",
            boxSizing: "border-box",
          }}
        >
          <section
            aria-labelledby="global-error-heading"
            style={{
              width: "100%",
              maxWidth: "480px",
              padding: "32px",
              boxSizing: "border-box",
              backgroundColor: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: "16px",
              textAlign: "center",
            }}
          >
            <p
              style={{
                color: "#2563eb",
                fontWeight: 700,
                fontSize: "18px",
              }}
            >
              JobTrack UK
            </p>

            <h1
              id="global-error-heading"
              style={{
                fontSize: "24px",
                marginTop: "24px",
              }}
            >
              Something went wrong
            </h1>

            <p
              role="alert"
              style={{
                color: "#475569",
                fontSize: "14px",
                lineHeight: 1.7,
              }}
            >
              The application encountered an unexpected
              error. Please try again or reload the page.
            </p>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "center",
                gap: "12px",
                marginTop: "24px",
              }}
            >
              <button
                type="button"
                onClick={retry ?? reset}
                style={{
                  minHeight: "44px",
                  padding: "12px 20px",
                  border: "none",
                  borderRadius: "10px",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Try again
              </button>

              <button
                type="button"
                onClick={() => window.location.reload()}
                style={{
                  minHeight: "44px",
                  padding: "12px 20px",
                  border: "1px solid #64748b",
                  borderRadius: "10px",
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  fontSize: "14px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Reload page
              </button>
            </div>
          </section>
        </main>
      </body>
    </html>
  );
}
