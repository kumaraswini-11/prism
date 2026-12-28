import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import {
  getMemberRole,
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { SettingsActionRow } from "@/features/settings/components/settings-action-row";
import {
  DeleteWorkspaceControl,
  LeaveWorkspaceControl,
  WorkspaceGeneralForm,
} from "@/features/settings/components/workspace-settings";
import { hasRole } from "@/lib/permissions";

export const metadata: Metadata = {
  title: "General Settings",
};

async function WorkspaceSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [session, permissions] = await Promise.all([
    requireSession(),
    getWorkspacePermissions(workspace.id, [
      "organizationUpdate",
      "organizationDelete",
    ]),
  ]);
  const role = await getMemberRole(workspace.id, session.user.id);
  const isOwner = hasRole(role, "owner");
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">General</h1>
        <p className="text-sm text-muted-foreground">
          Workspace-wide identity, access boundaries, and irreversible
          operations.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle render={<h2>Workspace identity</h2>} />
          <CardDescription>
            The workspace name appears everywhere; the slug forms every URL.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {permissions.organizationUpdate ? (
            <WorkspaceGeneralForm
              slug={slug}
              defaultValues={{ name: workspace.name, slug: workspace.slug }}
            />
          ) : (
            <dl className="grid gap-2 text-sm">
              <dt className="font-medium">Name</dt>
              <dd>{workspace.name}</dd>
              <dt className="font-medium">URL slug</dt>
              <dd>{workspace.slug}</dd>
            </dl>
          )}
        </CardContent>
      </Card>
      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle render={<h2>Danger zone</h2>} />
          <CardDescription>
            Leaving and deletion affect your access immediately. Workspace
            deletion removes its teams, issues, cycles, projects, labels, and
            history.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!isOwner ? (
            <SettingsActionRow
              title="Leave workspace"
              description="You will lose access until someone invites you again."
            >
              <LeaveWorkspaceControl
                slug={slug}
                workspaceName={workspace.name}
              />
            </SettingsActionRow>
          ) : null}
          {permissions.organizationDelete ? (
            <SettingsActionRow
              title="Delete workspace"
              description="Permanently delete this workspace and everything in it. This cannot be undone."
              destructive
            >
              <DeleteWorkspaceControl
                slug={slug}
                workspaceName={workspace.name}
              />
            </SettingsActionRow>
          ) : null}
          {isOwner && !permissions.organizationDelete ? (
            <p className="text-sm text-muted-foreground">
              Only owners can delete this workspace.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

export default function WorkspaceSettingsPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <WorkspaceSettings params={params} />
    </Suspense>
  );
}
