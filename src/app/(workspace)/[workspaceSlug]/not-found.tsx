import Link from "next/link";

import { Button } from "@/components/shadcn-ui/button";

// Cross-tenant probes and stale links land here: requireWorkspaceAccess
// calls notFound() when the workspace doesn't exist *for this user* —
// existence is never confirmed to non-members.
export default function WorkspaceNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        Workspace not found
      </h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        This workspace doesn&apos;t exist or you don&apos;t have access to it.
      </p>
      <Button render={<Link href="/" />} nativeButton={false}>
        Go home
      </Button>
    </div>
  );
}
