import { FolderKanban } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { EntityIcon } from "@/components/entity-icon";
import { GenericAvatar } from "@/components/generic-avatar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceProjectSummaries } from "@/data/project";
import {
  hasWorkspacePermission,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { CreateProjectDialog } from "@/features/project/components/create-project-dialog";
import { formatDateShort } from "@/lib/date";
import { PROJECT_STATUS_LABELS } from "@/lib/project-status";

export const metadata: Metadata = {
  title: "Projects",
};

async function ProjectsContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const [projects, canCreateProject] = await Promise.all([
    getWorkspaceProjectSummaries(workspace.id),
    hasWorkspacePermission(workspace.id, "project", "create"),
  ]);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="flex items-center justify-between">
        <h1 className="text-base font-semibold">Projects</h1>
        {canCreateProject ? (
          <CreateProjectDialog workspaceSlug={workspaceSlug} />
        ) : null}
      </header>
      {projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects yet"
          description="Projects group issues across teams around one outcome — a launch, a migration, a quarter's bet."
        />
      ) : (
        <ul className="divide-y rounded-md border">
          {projects.map((project) => (
            <li key={project.id}>
              <Link
                href={`/${workspaceSlug}/projects/${project.id}` as Route}
                className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/50"
              >
                <EntityIcon
                  icon={project.icon}
                  color={project.color}
                  name={project.name}
                  className="size-7 rounded-md"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {project.name}
                  </span>
                  {project.description ? (
                    <span className="block truncate text-xs text-muted-foreground">
                      {project.description}
                    </span>
                  ) : null}
                </span>
                {project.involved.length > 0 ? (
                  <span
                    className="hidden items-center -space-x-1.5 md:flex"
                    title={
                      project.involved.length === 1
                        ? `1 person involved`
                        : `${project.involved.length} people involved`
                    }
                  >
                    {project.involved.slice(0, 3).map((person) => (
                      <GenericAvatar
                        key={person.id}
                        name={person.name ?? "?"}
                        src={person.image ?? undefined}
                        className="size-6 ring-1 ring-background"
                      />
                    ))}
                    {project.involved.length > 3 ? (
                      <span className="pl-2.5 text-xs text-muted-foreground">
                        +{project.involved.length - 3}
                      </span>
                    ) : null}
                  </span>
                ) : null}
                {project.issueCount > 0 ? (
                  <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
                    {project.issueCount}{" "}
                    {project.issueCount === 1 ? "issue" : "issues"}
                  </span>
                ) : null}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {PROJECT_STATUS_LABELS[project.status] ?? project.status}
                </span>
                {project.targetDate ? (
                  <span className="hidden shrink-0 text-xs text-muted-foreground md:inline">
                    {formatDateShort(project.targetDate)}
                  </span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ProjectsSkeleton() {
  return (
    <div className="flex flex-col gap-4 py-2">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-7 w-28" />
      </div>
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

export default function ProjectsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense fallback={<ProjectsSkeleton />}>
      <ProjectsContent params={params} />
    </Suspense>
  );
}
