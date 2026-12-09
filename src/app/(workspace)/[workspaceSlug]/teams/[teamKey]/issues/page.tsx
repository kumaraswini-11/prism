import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getTeamIssues } from "@/data/issue";
import { requireTeamByKey } from "@/data/team";
import { requireWorkspaceAccess } from "@/data/workspace";
import { IssueList } from "@/features/issue/components/issue-list";

async function TeamIssuesContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug, teamKey } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const team = await requireTeamByKey(workspace.id, teamKey);
  if (!team) {
    notFound();
  }
  const issues = await getTeamIssues(workspace.id, team.id);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="flex items-baseline gap-3">
        <h1 className="text-base font-semibold">{team.name}</h1>
        <span className="text-sm text-muted-foreground">Issues</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {issues.length}
        </span>
      </header>
      <IssueList issues={issues} workspaceSlug={workspaceSlug} />
    </div>
  );
}

function TeamIssuesSkeleton() {
  return (
    <div className="flex flex-col gap-4 py-4">
      <div className="flex items-baseline gap-3 px-4">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-12" />
      </div>
      <div className="flex flex-col gap-2 px-3 pt-4">
        {["row-a", "row-b", "row-c", "row-d"].map((key) => (
          <Skeleton key={key} className="h-8 w-full" />
        ))}
      </div>
    </div>
  );
}

// cacheComponents: params is request-time data, awaited inside the Suspense
// boundary — never in the prerendered frame.
export default function TeamIssuesPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  return (
    <Suspense fallback={<TeamIssuesSkeleton />}>
      <TeamIssuesContent params={params} />
    </Suspense>
  );
}
