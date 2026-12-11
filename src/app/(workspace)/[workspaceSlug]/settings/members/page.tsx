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
import { getWorkspaceTeams } from "@/data/team";
import {
  getMemberRole,
  getPendingInvitations,
  getWorkspaceMembers,
  getWorkspacePermissions,
  requireWorkspaceAccess,
} from "@/data/workspace";
import {
  MemberRows,
  PendingInvitationRows,
} from "@/features/settings/components/member-management";
import { RolePermissionsDialog } from "@/features/settings/components/role-permissions-dialog";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form";

async function MembersSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [session, members, teams, permissions] = await Promise.all([
    requireSession(),
    getWorkspaceMembers(workspace.id),
    getWorkspaceTeams(workspace.id),
    getWorkspacePermissions(workspace.id, [
      "memberUpdate",
      "memberDelete",
      "invitationCreate",
      "invitationCancel",
    ]),
  ]);
  // better-auth deliberately lets only invitation creators list pending
  // invitations: invitation ids are acceptance links, so cancel-only members
  // must not receive them merely to cancel them (verified in plugin dist).
  const invitations = permissions.invitationCreate
    ? await getPendingInvitations(workspace.id)
    : [];
  const pending = invitations.filter(
    (invitation) => invitation.status === "pending",
  );
  const currentRole = await getMemberRole(workspace.id, session.user.id);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
          <p className="text-sm text-muted-foreground">
            Who belongs to {workspace.name} and how they got here.
          </p>
        </div>
        <RolePermissionsDialog />
      </div>

      {permissions.invitationCreate ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Invite a teammate
            </CardTitle>
            <CardDescription>
              Choose their starting team and role. They receive an email with a
              link that expires in 48 hours.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <InviteMemberForm organizationId={workspace.id} teams={teams} />
          </CardContent>
        </Card>
      ) : null}

      {permissions.invitationCreate && pending.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle role="heading" aria-level={2}>
              Pending invitations
            </CardTitle>
            <CardDescription>
              Sent but not yet accepted — links expire 48 hours after sending.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PendingInvitationRows
              slug={slug}
              invitations={pending}
              canResend={permissions.invitationCreate}
              canCancel={permissions.invitationCancel}
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            Members
          </CardTitle>
        </CardHeader>
        <CardContent>
          <MemberRows
            slug={slug}
            members={members}
            currentUserId={session.user.id}
            currentRole={currentRole}
            canUpdate={permissions.memberUpdate}
            canRemove={permissions.memberDelete}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function MembersSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-64" />
        </div>
        <Skeleton className="h-8 w-28" />
      </div>
      <Skeleton className="h-40 rounded-xl" />
      <Skeleton className="h-40 rounded-xl" />
    </div>
  );
}

export default function MembersPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <Suspense fallback={<MembersSkeleton />}>
      <MembersSettings params={params} />
    </Suspense>
  );
}
