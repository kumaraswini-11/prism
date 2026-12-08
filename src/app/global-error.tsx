"use client"; // Error boundaries must be Client Components

import { Button } from "@/components/shadcn-ui/button";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    // global-error must include html and body tags
    <html lang="en">
      <body>
        <div className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
          <div className="flex flex-col items-center gap-1 text-center">
            <h2 className="text-lg font-semibold">Something went wrong</h2>
            <p className="text-sm text-muted-foreground">
              An unexpected error occurred. You can try again.
            </p>
          </div>
          <Button type="button" variant="outline" onClick={() => retry()}>
            Try again
          </Button>
        </div>
      </body>
    </html>
  );
}
