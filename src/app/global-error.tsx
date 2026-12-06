"use client"; // Error boundaries must be Client Components

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    // global-error must include html and body tags
    <html lang="en">
      <body>
        <h2>Something went wrong!</h2>
        <button type="button" onClick={() => retry()}>
          Try again
        </button>
      </body>
    </html>
  );
}
