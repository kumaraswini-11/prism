import { notFound } from "next/navigation";
import { Suspense } from "react";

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
  const [issues, session, progress, updates, members] = await Promise.all([
    getProjectIssues(workspace.id, project.id),
    requireSession(),
    getProjectProgress(workspace.id, project.id),
    getProjectUpdates(workspace.id, project.id),
    getWorkspaceMembers(workspace.id),
  ]);
  const [canUpdateProject, canDeleteProject] = await Promise.all([
    hasWorkspacePermission(workspace.id, "project", "update"),
    hasWorkspacePermission(workspace.id, "project", "delete"),
  ]);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold">{project.name}</h1>
            {project.archivedAt ? (
              <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground">
                Archived
              </span>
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
            {canDeleteProject ? (
              <DeleteProjectButton
                workspaceSlug={workspaceSlug}
                projectId={project.id}
                projectName={project.name}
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
          <div
            className="h-1.5 w-40 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${progress.done} of ${progress.total} issues done`}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${progress.percent}%`,
                backgroundColor: "#10b981",
              }}
            />
          </div>
          <span className="text-xs text-muted-foreground">
            {progress.done} of {progress.total} done · {progress.percent}%
          </span>
        </div>
      ) : null}
      <ProjectUpdates
        workspaceSlug={workspaceSlug}
        projectId={project.id}
        updates={updates}
        canPost={canUpdateProject}
        currentUserId={session.user.id}
      />
      <IssueList issues={issues} workspaceSlug={workspaceSlug} />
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
