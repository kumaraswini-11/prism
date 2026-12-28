"use client";

import { Button } from "@/components/shadcn-ui/button";

// Segment-level boundary so an interior route failure keeps the workspace
// sidebar and header navigable instead of dropping to the root error page.
export default function WorkspaceError({ retry }: { retry: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="flex flex-col items-center gap-1">
        <h2 className="text-lg font-semibold">Something went wrong</h2>
        <p className="max-w-sm text-sm text-muted-foreground">
          This page could not be loaded. Try again, or use the sidebar to
          navigate elsewhere.
        </p>
      </div>
      <Button type="button" variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
