import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getProjectIssues } from "@/data/issue";
import { getProjectById } from "@/data/project";
import { requireWorkspaceAccess } from "@/data/workspace";
import { IssueList } from "@/features/issue/components/issue-list";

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
  const issues = await getProjectIssues(workspace.id, project.id);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="space-y-1">
        <h1 className="text-base font-semibold">{project.name}</h1>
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
