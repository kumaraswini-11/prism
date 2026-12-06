"use client"; // Error boundaries must be Client Components

export default function ErrorPage({ retry }: { retry: () => void }) {
  return (
    <div>
      <h2>Something went wrong!</h2>
      <button type="button" onClick={() => retry()}>
        Try again
      </button>
    </div>
  );
}
