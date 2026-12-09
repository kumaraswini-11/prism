import { FolderKanban } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { GenericAvatar } from "@/components/generic-avatar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceProjectSummaries } from "@/data/project";
import { requireWorkspaceAccess } from "@/data/workspace";
import { CreateProjectDialog } from "@/features/project/components/create-project-dialog";

const STATUS_LABELS: Record<string, string> = {
  backlog: "Backlog",
  planned: "Planned",
  started: "Started",
  paused: "Paused",
  completed: "Completed",
  canceled: "Canceled",
};

async function ProjectsContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const projects = await getWorkspaceProjectSummaries(workspace.id);

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="flex items-center justify-between">
        <h1 className="text-base font-semibold">Projects</h1>
        <CreateProjectDialog workspaceSlug={workspaceSlug} />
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
                href={
                  `/${workspaceSlug}/projects/${project.id}` as import("next").Route
                }
                className="flex items-center gap-3 px-3 py-2.5 transition-colors hover:bg-accent/50"
              >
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
                    className="flex items-center -space-x-1.5"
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
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {project.issueCount}{" "}
                    {project.issueCount === 1 ? "issue" : "issues"}
                  </span>
                ) : null}
                <span className="shrink-0 text-xs text-muted-foreground">
                  {STATUS_LABELS[project.status] ?? project.status}
                </span>
                {project.targetDate ? (
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {new Date(
                      `${project.targetDate}T00:00:00`,
                    ).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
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
