import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import { cycleDisplayName, getTeamCycles } from "@/data/cycle";
import { getTeamIssues } from "@/data/issue";
import { getWorkspaceLabels } from "@/data/label";
import { getWorkspaceProjects } from "@/data/project";
import { getTeamViews } from "@/data/saved-view";
import { requireTeamByKey } from "@/data/team";
import { getTeamWorkflowStates } from "@/data/workflow";
import {
  getMemberRole,
  getWorkspaceMembers,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { IssueBoard } from "@/features/issue/components/issue-board";
import { IssueFilterBar } from "@/features/issue/components/issue-filter-bar";
import { IssueList } from "@/features/issue/components/issue-list";
import { SaveViewButton } from "@/features/issue/components/save-view-button";
import { ViewToggle } from "@/features/issue/components/view-toggle";
import { ViewsStrip } from "@/features/issue/components/views-strip";
import {
  normalizeForSerialization,
  parseIssueFilters,
  serializeFilters,
} from "@/features/issue/filter-params";

async function TeamIssuesContent({
  params,
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { workspaceSlug, teamKey } = await params;
  const filters = parseIssueFilters(await searchParams);
  const display = filters.display === "board" ? "board" : "list";
  const filtered = Boolean(
    filters.state?.length ||
      filters.assignee?.length ||
      filters.label?.length ||
      filters.priority?.length ||
      filters.project ||
      filters.cycle,
  );
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const team = await requireTeamByKey(workspace.id, teamKey);
  if (!team) {
    notFound();
  }
  const [issues, states, members, labels, projects, views, allTeamCycles] =
    await Promise.all([
      getTeamIssues(workspace.id, team.id, filters),
      getTeamWorkflowStates(team.id),
      getWorkspaceMembers(workspace.id),
      getWorkspaceLabels(workspace.id),
      getWorkspaceProjects(workspace.id),
      getTeamViews(workspace.id, team.id),
      getTeamCycles(workspace.id, team.id),
    ]);
  const session = await requireSession();
  const role = await getMemberRole(workspace.id, session.user.id);
  // View deletion is owner/admin-grade by the permission map — showing the
  // control to members would be a dead button, so the strip never gets one.
  const canManageViews = (role ?? "")
    .split(",")
    .some((r) => ["owner", "admin"].includes(r.trim()));
  const serializedQuery = serializeFilters(normalizeForSerialization(filters));
  return (
    <div
      className={
        display === "board"
          ? "flex h-full min-h-0 flex-col gap-4 py-2"
          : "flex flex-col gap-4 py-2"
      }
    >
      <header className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-2">
        <h1 className="min-w-0 truncate text-base font-semibold">
          {team.name}
        </h1>
        <span className="shrink-0 text-sm text-muted-foreground">Issues</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {issues.length}
        </span>
        <span className="ml-auto flex flex-wrap items-center justify-end gap-1.5">
          <IssueFilterBar
            data={{
              states: states.map((state) => ({
                id: state.id,
                name: state.name,
                color: state.color,
                category: state.category,
              })),
              members: members.map((member) => ({
                userId: member.userId,
                name: member.name,
                email: member.email,
                image: member.image,
              })),
              labels,
              projects: projects.map((project) => ({
                id: project.id,
                name: project.name,
              })),
              cycles: allTeamCycles.map((cycle) => ({
                id: cycle.id,
                name: cycleDisplayName(cycle),
              })),
            }}
          />
          <ViewToggle display={display} />
        </span>
      </header>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <ViewsStrip
          basePath={`/${workspaceSlug}/teams/${teamKey}/issues`}
          views={views.map((view) => ({
            id: view.id,
            name: view.name,
            query: view.query,
          }))}
          activeQuery={serializedQuery}
          canManage={canManageViews}
          workspaceSlug={workspaceSlug}
        />
        {serializedQuery !== "" ? (
          <span className="ml-auto">
            <SaveViewButton
              workspaceSlug={workspaceSlug}
              teamId={team.id}
              currentQuery={serializedQuery}
            />
          </span>
        ) : null}
      </div>
      {display === "board" ? (
        <IssueBoard
          issues={issues}
          states={states}
          workspaceSlug={workspaceSlug}
        />
      ) : (
        <IssueList
          filtered={filtered}
          issues={issues}
          workspaceSlug={workspaceSlug}
        />
      )}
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
  searchParams,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<TeamIssuesSkeleton />}>
      <TeamIssuesContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
