import type { Metadata, Route } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";

import { EntityIcon } from "@/components/entity-icon";
import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceLabelsWithUsage } from "@/data/label";
import {
  countWorkspaceTeams,
  getWorkspaceTeamSettingsByKey,
} from "@/data/team";
import { getTeamWorkflowStates } from "@/data/workflow";
import {
  getWorkspaceMembers,
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { TeamCadenceControl } from "@/features/settings/components/team-cadence-control";
import {
  RenameTeamDialog,
  TeamKeyDialog,
} from "@/features/settings/components/team-general-controls";
import { TeamIdentityControl } from "@/features/settings/components/team-identity-control";
import { TeamLabelSection } from "@/features/settings/components/team-label-section";
import { TeamLifecycleControls } from "@/features/settings/components/team-lifecycle-controls";
import { TeamMembershipManager } from "@/features/settings/components/team-membership-manager";
import { TeamWorkflowSection } from "@/features/settings/components/team-workflow-section";

export const metadata: Metadata = {
  title: "Team Settings",
};

function ReadonlyField({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm font-medium">{label}</span>
      <span className="text-sm text-muted-foreground">{value}</span>
    </div>
  );
}

function EditableGeneralRow({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
      <ReadonlyField label={label} value={value} />
      {action}
    </div>
  );
}

async function TeamSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug: slug, teamKey } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [team, workspaceMembers, permissions, labels, teamCount] =
    await Promise.all([
      getWorkspaceTeamSettingsByKey(workspace.id, teamKey),
      getWorkspaceMembers(workspace.id),
      getWorkspacePermissions(workspace.id, [
        "teamUpdate",
        "teamDelete",
        "memberUpdate",
        "memberDelete",
        "labelCreate",
        "labelUpdate",
        "labelDelete",
      ]),
      getWorkspaceLabelsWithUsage(workspace.id),
      countWorkspaceTeams(workspace.id),
    ]);
  if (!team) notFound();

  const states = await getTeamWorkflowStates(team.id);
  const canConfigureTeam = permissions.teamUpdate;
  const canViewEmails = permissions.memberUpdate || permissions.memberDelete;
  const visibleTeamMembers = team.members.map((member) => ({
    teamId: member.teamId,
    userId: member.userId,
    name: member.name,
    email: canViewEmails ? member.email : null,
    image: member.image,
  }));
  const visibleWorkspaceMembers = workspaceMembers.map((member) => ({
    userId: member.userId,
    name: member.name,
    image: member.image,
  }));
  const workspaceLabels = labels.filter((label) => label.teamId === null);
  const teamLabels = labels.filter((label) => label.teamId === team.id);
  const cadenceLabel = team.cycleCadenceWeeks
    ? `${team.cycleCadenceWeeks} week${team.cycleCadenceWeeks === 1 ? "" : "s"}`
    : "No cadence";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <nav aria-label="Breadcrumb" className="text-sm text-muted-foreground">
          <ol className="flex flex-wrap items-center gap-1.5">
            <li>
              <Link
                href={`/${slug}/settings/teams` as Route}
                className="hover:text-foreground"
              >
                Teams
              </Link>
            </li>
            <li aria-hidden>/</li>
            <li aria-current="page" className="text-foreground">
              {team.name}
            </li>
          </ol>
        </nav>
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
            <EntityIcon
              icon={team.icon}
              color={team.color}
              name={team.name}
              className="size-8 rounded-lg"
            />
            {team.name}
          </h1>
          <p className="text-sm text-muted-foreground">
            Configuration owned by this team. Changes here do not affect other
            teams unless explicitly marked as workspace-level.
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle render={<h2>General</h2>} />
          <CardDescription>
            The team's display name and issue identifier prefix.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {canConfigureTeam ? (
            <>
              <EditableGeneralRow
                label="Name"
                value={team.name}
                action={
                  <RenameTeamDialog
                    slug={slug}
                    team={team}
                    trigger={
                      <Button type="button" variant="outline" size="sm">
                        Edit
                      </Button>
                    }
                  />
                }
              />
              <EditableGeneralRow
                label="Icon"
                value="Shown in the sidebar and navigation"
                action={
                  <TeamIdentityControl
                    slug={slug}
                    team={{
                      id: team.id,
                      name: team.name,
                      icon: team.icon,
                      color: team.color,
                    }}
                  />
                }
              />
              <EditableGeneralRow
                label="Issue key"
                value={team.key}
                action={
                  <TeamKeyDialog
                    slug={slug}
                    team={team}
                    trigger={
                      <Button type="button" variant="outline" size="sm">
                        Edit
                      </Button>
                    }
                  />
                }
              />
            </>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <ReadonlyField label="Name" value={team.name} />
              <ReadonlyField label="Issue key" value={team.key} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle render={<h2>Members</h2>} />
          <CardDescription>
            Team membership records who belongs to this team. It does not
            restrict workspace access.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamMembershipManager
            slug={slug}
            teamId={team.id}
            members={visibleTeamMembers}
            workspaceMembers={visibleWorkspaceMembers}
            canUpdate={permissions.memberUpdate}
            canRemove={permissions.memberDelete}
          />
        </CardContent>
      </Card>

      <TeamWorkflowSection
        slug={slug}
        teamId={team.id}
        states={states}
        canConfigure={canConfigureTeam}
      />

      <TeamLabelSection
        slug={slug}
        teamId={team.id}
        workspaceLabels={workspaceLabels}
        teamLabels={teamLabels}
        canCreate={permissions.labelCreate}
        canUpdate={permissions.labelUpdate}
        canDelete={permissions.labelDelete}
      />

      <Card>
        <CardHeader>
          <CardTitle render={<h2>Cycles</h2>} />
          <CardDescription>
            How long this team's automatically rolling cycles last.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {canConfigureTeam ? (
            <TeamCadenceControl
              slug={slug}
              teamId={team.id}
              value={team.cycleCadenceWeeks}
            />
          ) : (
            <ReadonlyField label="Cadence" value={cadenceLabel} />
          )}
        </CardContent>
      </Card>

      {canConfigureTeam || permissions.teamDelete ? (
        <Card className="border-destructive/40">
          <CardHeader>
            <CardTitle render={<h2>Danger zone</h2>} />
            <CardDescription>
              Lifecycle actions with broader or irreversible consequences.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TeamLifecycleControls
              slug={slug}
              team={team}
              isOnlyTeam={teamCount === 1}
              canUpdate={canConfigureTeam}
              canDelete={permissions.teamDelete}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default function TeamSettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-144 rounded-xl" />}>
      <TeamSettings params={params} />
    </Suspense>
  );
}
