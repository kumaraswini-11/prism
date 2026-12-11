import { ChevronRight, Plus } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Button } from "@/components/shadcn-ui/button";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceTeamSettings } from "@/data/team";
import {
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";

async function TeamsSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [teams, permissions] = await Promise.all([
    getWorkspaceTeamSettings(workspace.id),
    getWorkspacePermissions(workspace.id, ["teamCreate"]),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Teams</h1>
          <p className="text-sm text-muted-foreground">
            All teams in this workspace. Open a team to configure its members,
            workflow, labels, cycles, and lifecycle.
          </p>
        </div>
        {permissions.teamCreate ? (
          <CreateTeamDialog
            workspaceSlug={slug}
            trigger={
              <Button type="button">
                <Plus className="size-4" />
                Create team
              </Button>
            }
          />
        ) : null}
      </div>

      {teams.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center">
          <h2 className="font-medium">No teams yet</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            A team owns issues, workflow states, and cycles.
          </p>
        </div>
      ) : (
        <ul className="overflow-hidden rounded-lg border">
          {teams.map((team) => {
            const href = `/${slug}/settings/teams/${team.key}` as Route;
            return (
              <li key={team.id} className="border-b last:border-b-0">
                <Link
                  href={href}
                  className="flex items-center gap-4 px-4 py-3 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-medium">{team.name}</span>
                      {team.archivedAt ? (
                        <span className="rounded-full border px-1.5 py-0.5 text-xs text-muted-foreground">
                          Archived
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {team.key}-123 identifiers
                    </p>
                  </div>
                  <div className="hidden shrink-0 grid-cols-3 gap-6 text-right text-sm text-muted-foreground sm:grid">
                    <span>{team.memberCount} members</span>
                    <span>{team.issueCount} issues</span>
                    <span>{team.archivedAt ? "Archived" : "Active"}</span>
                  </div>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function TeamsSettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <TeamsSettings params={params} />
    </Suspense>
  );
}
