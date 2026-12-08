import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/shadcn-ui/button";

// The boundary cross-tenant probes actually reach: notFound() thrown from
// the workspace layout's sidebar resolves here, not to the segment's own
// not-found — a segment boundary wraps children, never its own layout.
// Copy therefore covers both unknown pages and inaccessible workspaces
// without confirming which one it was.
export const metadata: Metadata = {
  title: "Page not found",
  description: "The page you are looking for does not exist.",
};

export default function NotFound() {
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        This page doesn&apos;t exist or you don&apos;t have access to it.
      </p>
      <Button render={<Link href="/" />} nativeButton={false}>
        Go home
      </Button>
    </div>
  );
}
