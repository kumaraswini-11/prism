import { Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";

import { GenericAvatar } from "@/components/generic-avatar";
import { buttonVariants } from "@/components/shadcn-ui/button";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getRecentActivity } from "@/data/audit";
import { getWorkspaceTeams } from "@/data/team";
import {
  hasAnyWorkspacePermission,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { ActivityFeed } from "@/features/workspace/components/activity-feed";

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
  const [teams, activity, canManageMembers] = await Promise.all([
    getWorkspaceTeams(workspace.id),
    getRecentActivity(workspace.id),
    hasAnyWorkspacePermission(workspace.id, [
      ["member", "update"],
      ["member", "delete"],
      ["invitation", "create"],
      ["invitation", "cancel"],
    ]),
  ]);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {workspace.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {workspace.members.length}{" "}
          {workspace.members.length === 1 ? "member" : "members"} ·{" "}
          {teams.length} {teams.length === 1 ? "team" : "teams"}
        </p>
      </div>

      <section aria-labelledby="teams-heading" className="flex flex-col gap-3">
        <h2 id="teams-heading" className="text-sm font-medium">
          Teams
        </h2>
        <ul className="grid gap-3 sm:grid-cols-2">
          {teams.map((team) => (
            <li
              key={team.id}
              className="flex items-center gap-3 rounded-lg border p-3"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted">
                <Users className="size-4 text-muted-foreground" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{team.name}</p>
                <p className="text-xs text-muted-foreground">
                  {team.memberCount}{" "}
                  {team.memberCount === 1 ? "member" : "members"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="members-heading"
        className="flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="members-heading" className="text-sm font-medium">
            Members
          </h2>
          {canManageMembers ? (
            <Link
              href={`/${slug}/settings/members` as import("next").Route}
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Manage members
            </Link>
          ) : null}
        </div>
        <ul className="flex flex-wrap gap-2">
          {workspace.members.map((member) => (
            <li key={member.id}>
              {/* The avatar carries no text a screen reader can use — the
                  sr-only name is the accessible content, the avatar visual. */}
              <GenericAvatar
                name={member.user?.name ?? member.userId}
                src={member.user?.image ?? undefined}
              />
              <span className="sr-only">
                {member.user?.name ?? member.userId}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="activity-heading"
        className="flex flex-col gap-3"
      >
        <h2 id="activity-heading" className="text-sm font-medium">
          Recent activity
        </h2>
        <ActivityFeed events={activity} />
      </section>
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
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-16" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Skeleton className="h-16 rounded-lg" />
          <Skeleton className="h-16 rounded-lg" />
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-20 rounded-lg" />
      </div>
    </div>
  );
}

export default function WorkspacePage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<WorkspaceHomeSkeleton />}>
        <WorkspaceHome params={params} />
      </Suspense>
    </div>
  );
}
