import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getEntityTimeline } from "@/data/audit";
import { requireSession } from "@/data/auth";
import { getIssueComments } from "@/data/comment";
import {
  cycleDisplayName,
  getCycleById,
  getWorkspaceAssignableCycles,
} from "@/data/cycle";
import {
  getIssueByIdentifier,
  getParentSummary,
  getSubIssues,
} from "@/data/issue";
import { getWorkspaceLabels } from "@/data/label";
import { getProjectById, getWorkspaceProjects } from "@/data/project";
import { getWorkspaceTeams } from "@/data/team";
import { getTeamWorkflowStates } from "@/data/workflow";
import {
  getMemberRole,
  getWorkspaceMembers,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { IssueDetail } from "@/features/issue/components/issue-detail";
import { IssueList } from "@/features/issue/components/issue-list";
import {
  IssueTimeline,
  type TimelineComment,
  type TimelineEvent,
} from "@/features/issue/components/issue-timeline";
import { NewIssueDialog } from "@/features/issue/components/new-issue-dialog";

async function IssueDetailContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string; issueKey: string }>;
}) {
  const { workspaceSlug, issueKey } = await params;
  const [workspace, session] = await Promise.all([
    requireWorkspaceAccess(workspaceSlug),
    requireSession(),
  ]);
  const issue = await getIssueByIdentifier(workspace.id, issueKey);
  if (!issue) {
    notFound();
  }
  const [
    states,
    members,
    projects,
    workspaceLabels,
    workspaceTeams,
    assignableCycles,
    comments,
    events,
    subIssues,
    role,
  ] = await Promise.all([
    getTeamWorkflowStates(issue.teamId),
    getWorkspaceMembers(workspace.id),
    getWorkspaceProjects(workspace.id),
    getWorkspaceLabels(workspace.id),
    getWorkspaceTeams(workspace.id),
    getWorkspaceAssignableCycles(workspace.id),
    getIssueComments(workspace.id, issue.id),
    getEntityTimeline(workspace.id, "issue", issue.id),
    getSubIssues(workspace.id, issue.id),
    getMemberRole(workspace.id, session.user.id),
  ]);

  // One stream, two provenances — newest first. comment.created events are
  // dropped here: the comment itself renders richer in the same position,
  // and showing both is noise, not thoroughness.
  const entries: (TimelineEvent | TimelineComment)[] = [
    ...events
      .filter((event) => event.action !== "comment.created")
      .map(
        (event): TimelineEvent => ({
          kind: "event",
          id: event.id,
          actorName: event.actorName,
          actorImage: event.actorImage,
          action: event.action,
          metadata: event.metadata,
          createdAt: event.createdAt,
        }),
      ),
    ...comments.map(
      (comment): TimelineComment => ({
        kind: "comment",
        id: comment.id,
        authorId: comment.authorId,
        authorName: comment.authorName,
        authorImage: comment.authorImage,
        body: comment.body,
        createdAt: comment.createdAt,
      }),
    ),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const teamCycles = assignableCycles.filter(
    (cycle) => cycle.teamId === issue.teamId,
  );
  const cycleOptions = teamCycles.map((cycle) => ({
    id: cycle.id,
    name: cycleDisplayName(cycle),
  }));
  if (
    issue.cycleId &&
    !teamCycles.some((cycle) => cycle.id === issue.cycleId)
  ) {
    const linked = await getCycleById(workspace.id, issue.cycleId);
    if (linked) {
      cycleOptions.push({
        id: linked.id,
        name: `${cycleDisplayName(linked)} (completed)`,
      });
    }
  }

  const isAdmin = role === "owner" || role === "admin";

  const parent = issue.parentId
    ? await getParentSummary(workspace.id, issue.parentId)
    : null;

  // Archived projects leave the picker but keep their issue links —
  // resolve the linked one by name or the select renders a raw uuid.
  const projectOptions = projects.map((project) => ({
    id: project.id,
    name: project.name,
  }));
  if (
    issue.projectId &&
    !projects.some((project) => project.id === issue.projectId)
  ) {
    const linked = await getProjectById(workspace.id, issue.projectId);
    if (linked) {
      projectOptions.push({ id: linked.id, name: `${linked.name} (archived)` });
    }
  }

  return (
    <div className="flex flex-1 flex-col divide-y">
      <IssueDetail
        workspaceSlug={workspaceSlug}
        issue={{
          id: issue.id,
          teamKey: issue.key,
          number: issue.number,
          title: issue.title,
          description: issue.description,
          stateId: issue.stateId,
          priority: issue.priority,
          estimate: issue.estimate,
          assigneeId: issue.assigneeId,
          projectId: issue.projectId,
          cycleId: issue.cycleId,
          dueDate: issue.dueDate,
          labels: issue.labels,
        }}
        parent={parent}
        states={states.map((state) => ({
          id: state.id,
          name: state.name,
          color: state.color,
          category: state.category,
        }))}
        members={members.map((member) => ({
          userId: member.userId,
          name: member.name,
          image: member.image,
        }))}
        projects={projectOptions}
        cycles={cycleOptions}
        availableLabels={workspaceLabels
          .filter(
            (label) => label.teamId === null || label.teamId === issue.teamId,
          )
          .map((label) => ({
            id: label.id,
            name: label.name,
            color: label.color,
          }))}
        canDelete={isAdmin}
      />
      <section className="py-4">
        <div className="flex items-center justify-between pb-3">
          <h2 className="text-sm font-medium text-muted-foreground">
            Sub-issues
          </h2>
          <NewIssueDialog
            workspaceSlug={workspaceSlug}
            parentId={issue.id}
            defaultTeamId={issue.teamId}
            triggerLabel="Add sub-issue"
            data={{
              teams: workspaceTeams
                .filter((team) => team.id === issue.teamId)
                .map((team) => ({
                  id: team.id,
                  name: team.name,
                  key: team.key,
                })),
              members: members.map((member) => ({
                userId: member.userId,
                name: member.name,
              })),
              labels: workspaceLabels,
              projects: projects.map((project) => ({
                id: project.id,
                name: project.name,
              })),
              cycles: cycleOptions.map((cycle) => ({
                id: cycle.id,
                teamId: issue.teamId,
                label: cycle.name,
              })),
            }}
          />
        </div>
        {subIssues.length > 0 ? (
          <IssueList issues={subIssues} workspaceSlug={workspaceSlug} />
        ) : null}
      </section>
      <IssueTimeline
        workspaceSlug={workspaceSlug}
        issueId={issue.id}
        entries={entries}
        currentUserId={session.user.id}
      />
    </div>
  );
}

function IssueDetailSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-6 py-2">
      <div className="space-y-2">
        <Skeleton className="h-3 w-16" />
        <Skeleton className="h-7 w-2/3" />
      </div>
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

// cacheComponents: params is request-time data, awaited inside the Suspense
// boundary — never in the prerendered frame.
export default function IssueDetailPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; issueKey: string }>;
}) {
  return (
    <Suspense fallback={<IssueDetailSkeleton />}>
      <IssueDetailContent params={params} />
    </Suspense>
  );
}
