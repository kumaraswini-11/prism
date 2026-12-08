import Link from "next/link";
import { Suspense } from "react";

import { buttonVariants } from "@/components/shadcn-ui/button";
import { requireWorkspaceAccess } from "@/data/workspace";

// cacheComponents: request-time access lives inside Suspense — the shell
// prerenders, the workspace content streams in.
async function WorkspaceHome({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  // params is request-time data on dynamic routes — awaited inside the
  // Suspense boundary, never in the prerendered shell.
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {workspace.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {workspace.members.length}{" "}
          {workspace.members.length === 1 ? "member" : "members"}
        </p>
      </div>
      <div className="flex gap-3">
        <Link
          href={`/${slug}/settings/members` as import("next").Route}
          className={buttonVariants({ variant: "outline" })}
        >
          Manage members
        </Link>
      </div>
    </div>
  );
}

export default function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <main className="mx-auto w-full max-w-3xl p-6">
      <Suspense fallback={null}>
        <WorkspaceHome params={params} />
      </Suspense>
    </main>
  );
}
