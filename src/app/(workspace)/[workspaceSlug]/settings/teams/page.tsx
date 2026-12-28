import { ChevronRight, Plus } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EntityIcon } from "@/components/entity-icon";
import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@/components/shadcn-ui/item";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceTeamSettings } from "@/data/team";
import {
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";

export const metadata: Metadata = {
  title: "Teams",
};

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
        // The row IS the link — Item's render prop composes the anchor so
        // the whole surface is one tab stop with the primitive's focus
        // chrome. The ul/li wrapper preserves real list semantics around
        // that anchor instead of putting an interactive element in list's place.
        <ul className="flex w-full flex-col gap-2.5">
          {teams.map((team) => {
            const href = `/${slug}/settings/teams/${team.key}` as Route;
            return (
              <li key={team.id}>
                <Item size="sm" render={<Link href={href} />}>
                  <EntityIcon
                    icon={team.icon}
                    color={team.color}
                    name={team.name}
                    className="size-7 rounded-md"
                  />
                  <ItemContent>
                    <ItemTitle className="truncate">
                      <span className="flex items-center gap-2">
                        {team.name}
                        {team.archivedAt ? (
                          <Badge
                            variant="outline"
                            className="text-muted-foreground"
                          >
                            Archived
                          </Badge>
                        ) : null}
                      </span>
                    </ItemTitle>
                    <ItemDescription className="truncate">
                      {team.key}-123 identifiers
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    <div className="hidden shrink-0 grid-cols-3 gap-6 text-right text-sm text-muted-foreground sm:grid">
                      <span>{team.memberCount} members</span>
                      <span>{team.issueCount} issues</span>
                      <span>{team.archivedAt ? "Archived" : "Active"}</span>
                    </div>
                    <ChevronRight
                      className="size-4 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </ItemActions>
                </Item>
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
