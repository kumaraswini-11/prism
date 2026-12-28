import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import { getAssignedIssues, getCreatedIssues } from "@/data/issue";
import { requireWorkspaceAccess } from "@/data/workspace";
import {
  MyWorkAssignedList,
  MyWorkCreatedList,
} from "@/features/issue/components/my-work-lists";
import { MyWorkTabs } from "@/features/issue/components/my-work-tabs";

export const metadata: Metadata = {
  title: "My Work",
};

async function MyWorkContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const session = await requireSession();
  const userId = session.user.id;
  const [assigned, created] = await Promise.all([
    getAssignedIssues(workspace.id, userId),
    getCreatedIssues(workspace.id, userId),
  ]);
  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="flex items-baseline gap-3">
        <h1 className="text-base font-semibold">My Work</h1>
        <span className="text-sm text-muted-foreground">
          Across all teams in {workspace.name}
        </span>
      </header>
      <MyWorkTabs
        assignedCount={assigned.items.length}
        createdCount={created.length}
        assigned={
          <MyWorkAssignedList
            issues={assigned.items}
            hasMore={assigned.hasMore}
            workspaceSlug={workspaceSlug}
          />
        }
        created={
          <MyWorkCreatedList issues={created} workspaceSlug={workspaceSlug} />
        }
      />
    </div>
  );
}

// cacheComponents: params are awaited inside the boundary, never in the
// shell — the shell prerenders, the personal content streams.
export default function MyWorkPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 py-2">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-8 w-56" />
          <Skeleton className="h-64 w-full" />
        </div>
      }
    >
      <MyWorkContent params={params} />
    </Suspense>
  );
}
