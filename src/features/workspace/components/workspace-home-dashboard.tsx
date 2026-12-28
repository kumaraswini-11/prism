import { CircleCheck, FolderKanban, Repeat } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { EmptyState } from "@/components/empty-state";
import { EntityIcon } from "@/components/entity-icon";
import { ProgressBar } from "@/components/progress-bar";
import type { getWorkspaceActiveCycleWindow } from "@/data/cycle";
import type { getHomeAssignedIssues } from "@/data/issue";
import type { getHomeProjectWindow } from "@/data/project";
import { IssueListRow } from "@/features/issue/components/issue-list";
import { WorkspaceNewIssue } from "@/features/issue/components/workspace-new-issue";
import { formatDateShort } from "@/lib/date";
import { projectHealthPresentation } from "@/lib/project-health";
import { cn } from "@/lib/utils";

type AssignedWindow = Awaited<ReturnType<typeof getHomeAssignedIssues>>;
type CycleWindow = Awaited<ReturnType<typeof getWorkspaceActiveCycleWindow>>;
type ProjectWindow = Awaited<ReturnType<typeof getHomeProjectWindow>>;

function route(href: string) {
  return href as Route;
}

function SectionHeader({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 id={id} className="text-sm font-medium">
        {title}
      </h2>
      {action}
    </div>
  );
}

function SectionLink({ href, children }: { href: string; children: string }) {
  return (
    <Link
      href={route(href)}
      className="text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
    >
      {children}
    </Link>
  );
}

function YourWork({
  workspaceSlug,
  workspaceId,
  assigned,
}: {
  workspaceSlug: string;
  workspaceId: string;
  assigned: AssignedWindow;
}) {
  return (
    <section aria-labelledby="home-your-work" className="flex flex-col gap-3">
      <SectionHeader
        id="home-your-work"
        title="Your work"
        action={
          <SectionLink href={`/${workspaceSlug}/my-work`}>View all</SectionLink>
        }
      />
      {assigned.items.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="Nothing assigned to you"
          description="Create an issue or ask a teammate to assign one — overdue, due-today, and in-progress work will appear here first."
          action={
            <WorkspaceNewIssue
              workspaceSlug={workspaceSlug}
              workspaceId={workspaceId}
              triggerLabel="Create an issue"
            />
          }
        />
      ) : (
        <>
          <ul className="border-y">
            {assigned.items.map((issue) => (
              <IssueListRow
                key={issue.id}
                issue={issue}
                href={route(
                  `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}`,
                )}
              />
            ))}
          </ul>
          {assigned.hasMore ? (
            <p className="text-xs text-muted-foreground">
              Showing the first {assigned.items.length} priority items — My Work
              has the full list.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

function cycleTiming(item: CycleWindow["items"][number]) {
  if (item.isOverdue) {
    const days = Math.abs(item.daysRemaining);
    return `${days} ${days === 1 ? "day" : "days"} overdue`;
  }
  if (item.daysRemaining === 0) return "Ends today";
  if (item.daysRemaining === 1) return "1 day left";
  return `${item.daysRemaining} days left`;
}

function Cycles({
  workspaceSlug,
  cycles,
  firstTeamKey,
}: {
  workspaceSlug: string;
  cycles: CycleWindow;
  firstTeamKey?: string;
}) {
  return (
    <section aria-labelledby="home-cycles" className="flex flex-col gap-3">
      <SectionHeader id="home-cycles" title="Cycles" />
      {cycles.items.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No active cycles"
          description="When a team starts a cycle, its progress and remaining time will appear here."
          action={
            firstTeamKey ? (
              <SectionLink
                href={`/${workspaceSlug}/teams/${firstTeamKey}/cycles`}
              >
                Open team cycles
              </SectionLink>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-md border">
            {cycles.items.map((item) => {
              const unfinished = item.progress.total - item.progress.done;
              return (
                <li key={item.id}>
                  <Link
                    href={route(
                      `/${workspaceSlug}/teams/${item.teamKey}/cycles`,
                    )}
                    className="flex flex-col gap-2 px-3 py-2.5 transition-colors hover:bg-accent/50"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {item.displayName}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {item.teamName} · {formatDateShort(item.startsOn)} –{" "}
                          {formatDateShort(item.endsOn)}
                        </span>
                      </span>
                      <span
                        className={cn(
                          "shrink-0 text-xs",
                          item.isOverdue
                            ? "font-medium text-destructive"
                            : "text-muted-foreground",
                        )}
                      >
                        {cycleTiming(item)}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-3">
                      <ProgressBar
                        done={item.progress.done}
                        total={item.progress.total}
                      />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {item.progress.done} of {item.progress.total} done
                      </span>
                    </span>
                    {item.isOverdue ? (
                      <span className="text-xs text-muted-foreground">
                        End date passed — complete this cycle
                        {unfinished > 0
                          ? ` to roll ${unfinished} unfinished ${
                              unfinished === 1 ? "issue" : "issues"
                            } forward`
                          : " when ready"}
                        .
                      </span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
          {cycles.hasMore ? (
            <p className="text-xs text-muted-foreground">
              Showing the first {cycles.items.length} active cycles. Each row
              opens its team's full cycle list.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

function Projects({
  workspaceSlug,
  projects,
}: {
  workspaceSlug: string;
  projects: ProjectWindow;
}) {
  return (
    <section aria-labelledby="home-projects" className="flex flex-col gap-3">
      <SectionHeader
        id="home-projects"
        title="Projects"
        action={
          <SectionLink href={`/${workspaceSlug}/projects`}>
            View all
          </SectionLink>
        }
      />
      {projects.items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No active projects"
          description="Projects group issues across teams around one outcome. Active projects will show health, progress, and target dates here."
          action={
            <SectionLink href={`/${workspaceSlug}/projects`}>
              Open projects
            </SectionLink>
          }
        />
      ) : (
        <>
          <ul className="divide-y rounded-md border">
            {projects.items.map((item) => {
              const health = item.latestHealth
                ? projectHealthPresentation(item.latestHealth)
                : null;
              return (
                <li key={item.id}>
                  <Link
                    href={route(`/${workspaceSlug}/projects/${item.id}`)}
                    className="flex flex-col gap-2 px-3 py-2.5 transition-colors hover:bg-accent/50"
                  >
                    <span className="flex items-center justify-between gap-3">
                      <span className="flex min-w-0 items-center gap-2">
                        <EntityIcon
                          icon={item.icon}
                          color={item.color}
                          name={item.name}
                        />
                        {health ? (
                          <span
                            aria-hidden
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: health.color }}
                          />
                        ) : null}
                        <span className="truncate text-sm font-medium">
                          {item.name}
                        </span>
                        {health ? (
                          <span className="sr-only">{health.label}</span>
                        ) : null}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground">
                        {item.targetDate
                          ? formatDateShort(item.targetDate)
                          : "No target date"}
                      </span>
                    </span>
                    <span className="flex items-center justify-between gap-3">
                      <ProgressBar
                        done={item.progress.done}
                        total={item.progress.total}
                      />
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {item.progress.total === 0
                          ? "No issues"
                          : `${item.progress.done} of ${item.progress.total} done`}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          {projects.hasMore ? (
            <p className="text-xs text-muted-foreground">
              Showing the first {projects.items.length} active projects — View
              all for the full list.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

export function WorkspaceHomeDashboard({
  workspaceSlug,
  workspaceId,
  firstTeamKey,
  assigned,
  cycles,
  projects,
  activity,
}: {
  workspaceSlug: string;
  workspaceId: string;
  firstTeamKey?: string;
  assigned: AssignedWindow;
  cycles: CycleWindow;
  projects: ProjectWindow;
  activity: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-8">
      <YourWork
        workspaceSlug={workspaceSlug}
        workspaceId={workspaceId}
        assigned={assigned}
      />
      <div className="grid gap-8 lg:grid-cols-2">
        <Cycles
          workspaceSlug={workspaceSlug}
          cycles={cycles}
          firstTeamKey={firstTeamKey}
        />
        <Projects workspaceSlug={workspaceSlug} projects={projects} />
      </div>
      <section aria-labelledby="home-activity" className="flex flex-col gap-3">
        <SectionHeader id="home-activity" title="Recent activity" />
        {activity}
      </section>
    </div>
  );
}
