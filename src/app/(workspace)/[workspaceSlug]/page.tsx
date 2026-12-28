import type { Metadata } from "next";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getRecentActivity } from "@/data/audit";
import { requireSession } from "@/data/auth";
import { getWorkspaceActiveCycleWindow } from "@/data/cycle";
import { getHomeAssignedIssues } from "@/data/issue";
import { getHomeProjectWindow } from "@/data/project";
import { getWorkspaceTeams } from "@/data/team";
import {
  countWorkspaceMembers,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { ActivityFeed } from "@/features/workspace/components/activity-feed";
import { WorkspaceHomeDashboard } from "@/features/workspace/components/workspace-home-dashboard";

export const metadata: Metadata = {
  title: "Home",
};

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
  const session = await requireSession();
  const [memberCount, teams, assigned, cycles, projects, activity] =
    await Promise.all([
      countWorkspaceMembers(workspace.id),
      getWorkspaceTeams(workspace.id),
      getHomeAssignedIssues(workspace.id, session.user.id),
      getWorkspaceActiveCycleWindow(workspace.id),
      getHomeProjectWindow(workspace.id),
      getRecentActivity(workspace.id),
    ]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {workspace.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {memberCount} {memberCount === 1 ? "member" : "members"} ·{" "}
          {teams.length} {teams.length === 1 ? "team" : "teams"}
        </p>
      </div>
      <WorkspaceHomeDashboard
        workspaceSlug={slug}
        workspaceId={workspace.id}
        firstTeamKey={teams[0]?.key}
        assigned={assigned}
        cycles={cycles}
        projects={projects}
        activity={<ActivityFeed events={activity} />}
      />
    </div>
  );
}

function WorkspaceHomeSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
      <Skeleton className="h-44 rounded-lg" />
      <div className="grid gap-8 lg:grid-cols-2">
        <Skeleton className="h-52 rounded-lg" />
        <Skeleton className="h-52 rounded-lg" />
      </div>
      <Skeleton className="h-40 rounded-lg" />
    </div>
  );
}

export default function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-5xl">
      <Suspense fallback={<WorkspaceHomeSkeleton />}>
        <WorkspaceHome params={params} />
      </Suspense>
    </div>
  );
}
