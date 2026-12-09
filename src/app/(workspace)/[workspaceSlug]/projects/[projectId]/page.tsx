import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import { getProjectIssues } from "@/data/issue";
import { getProjectById } from "@/data/project";
import { getMemberRole, requireWorkspaceAccess } from "@/data/workspace";
import { IssueList } from "@/features/issue/components/issue-list";
import {
  ArchiveProjectButton,
  UnarchiveProjectButton,
} from "@/features/project/components/archive-project-button";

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
  const [issues, session] = await Promise.all([
    getProjectIssues(workspace.id, project.id),
    requireSession(),
  ]);
  const role = await getMemberRole(workspace.id, session.user.id);
  const canArchive = role === "owner" || role === "admin";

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
          {canArchive ? (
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
        {project.description ? (
          <p className="max-w-2xl text-sm whitespace-pre-wrap text-muted-foreground">
            {project.description}
          </p>
        ) : null}
      </header>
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
