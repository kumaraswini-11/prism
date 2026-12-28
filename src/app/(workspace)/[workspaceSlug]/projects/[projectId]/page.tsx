import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EntityIcon } from "@/components/entity-icon";
import { Badge } from "@/components/shadcn-ui/badge";
import { Progress } from "@/components/shadcn-ui/progress";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import { getProjectIssues } from "@/data/issue";
import {
  getProjectById,
  getProjectProgress,
  getProjectUpdates,
} from "@/data/project";
import {
  getWorkspaceMembers,
  hasWorkspacePermission,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { IssueList } from "@/features/issue/components/issue-list";
import {
  ArchiveProjectButton,
  UnarchiveProjectButton,
} from "@/features/project/components/archive-project-button";
import { DeleteProjectButton } from "@/features/project/components/delete-project-button";
import { EditProjectDialog } from "@/features/project/components/edit-project-dialog";
import { ProjectUpdates } from "@/features/project/components/project-updates";

export const metadata: Metadata = {
  title: "Project",
};

async function ProjectContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
}) {
  const { workspaceSlug, projectId } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const project = await getProjectById(workspace.id, projectId);
  if (!project) {
    notFound();
  }
  const [
    issues,
    session,
    progress,
    updates,
    members,
    canUpdateProject,
    canDeleteProject,
  ] = await Promise.all([
    getProjectIssues(workspace.id, project.id),
    requireSession(),
    getProjectProgress(workspace.id, project.id),
    getProjectUpdates(workspace.id, project.id),
    getWorkspaceMembers(workspace.id),
    hasWorkspacePermission(workspace.id, "project", "update"),
    hasWorkspacePermission(workspace.id, "project", "delete"),
  ]);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <EntityIcon
              icon={project.icon}
              color={project.color}
              name={project.name}
              className="size-6 rounded-md"
            />
            <h1 className="text-base font-semibold">{project.name}</h1>
            {project.archivedAt ? (
              <Badge variant="outline" className="text-muted-foreground">
                Archived
              </Badge>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {canUpdateProject ? (
              <EditProjectDialog
                workspaceSlug={workspaceSlug}
                project={project}
                members={members.map((m) => ({ id: m.userId, name: m.name }))}
              />
            ) : null}
            {canUpdateProject ? (
              project.archivedAt ? (
                <UnarchiveProjectButton
                  workspaceSlug={workspaceSlug}
                  projectId={project.id}
                />
              ) : (
                <ArchiveProjectButton
                  workspaceSlug={workspaceSlug}
                  projectId={project.id}
                  projectName={project.name}
                />
              )
            ) : null}
            {canDeleteProject ? (
              <DeleteProjectButton
                workspaceSlug={workspaceSlug}
                projectId={project.id}
                projectName={project.name}
              />
            ) : null}
          </div>
        </div>
        {project.description ? (
          <p className="max-w-2xl text-sm whitespace-pre-wrap text-muted-foreground">
            {project.description}
          </p>
        ) : null}
      </header>
      {progress.percent !== null ? (
        <div className="flex items-center gap-3">
          <Progress
            value={progress.percent}
            aria-label={`${progress.done} of ${progress.total} issues done`}
            className="w-40"
          />
          <span className="text-xs text-muted-foreground">
            {progress.done} of {progress.total} done · {progress.percent}%
          </span>
        </div>
      ) : null}
      <ProjectUpdates
        workspaceSlug={workspaceSlug}
        projectId={project.id}
        updates={updates.items}
        hasMore={updates.hasMore}
        canPost={canUpdateProject}
        currentUserId={session.user.id}
      />
      <IssueList issues={issues.items} workspaceSlug={workspaceSlug} />
      {issues.hasMore ? (
        <p className="px-3 text-xs text-muted-foreground">
          Showing the {issues.items.length} most recently updated issues in this
          project. Use team filters to narrow older items.
        </p>
      ) : null}
    </div>
  );
}

export default function ProjectPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; projectId: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="m-2 h-40 w-full" />}>
      <ProjectContent params={params} />
    </Suspense>
  );
}
