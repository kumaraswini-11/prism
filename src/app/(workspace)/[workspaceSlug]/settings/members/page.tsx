import { Suspense } from "react";

import { GenericAvatar } from "@/components/generic-avatar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/shadcn-ui/item";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceTeams } from "@/data/team";
import {
  getPendingInvitations,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { InviteMemberForm } from "@/features/workspace/components/invite-member-form";

async function MembersSettings({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  // params is request-time data on dynamic routes — awaited inside the
  // Suspense boundary, never in the prerendered shell.
  const { workspaceSlug: slug } = await params;
  const workspace = await requireWorkspaceAccess(slug);
  const [invitations, teams] = await Promise.all([
    getPendingInvitations(workspace.id),
    getWorkspaceTeams(workspace.id),
  ]);
  const pending = invitations.filter(
    (invitation) => invitation.status === "pending",
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Members</h1>
        <p className="text-sm text-muted-foreground">
          Who belongs to {workspace.name} and how they got here.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            Invite a teammate
          </CardTitle>
          <CardDescription>
            Members can view and join all teams, projects and tasks in this
            workspace. They receive an email with a link that expires in 48
            hours.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteMemberForm organizationId={workspace.id} teams={teams} />
        </CardContent>
      </Card>

      {pending.length > 0 ? (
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
            <ItemGroup>
              {pending.map((invitation) => (
                <Item key={invitation.id} size="sm">
                  <ItemMedia>
                    <GenericAvatar name={invitation.email} />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle className="truncate">
                      {invitation.email}
                    </ItemTitle>
                  </ItemContent>
                  <ItemActions>
                    <span className="text-xs text-muted-foreground capitalize">
                      {invitation.role} — pending
                    </span>
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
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
          <ItemGroup>
            {workspace.members.map((member) => (
              <Item key={member.id} size="sm">
                <ItemMedia>
                  <GenericAvatar
                    name={member.user?.name ?? member.userId}
                    src={member.user?.image ?? undefined}
                  />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle className="truncate">
                    {member.user?.name ?? member.userId}
                  </ItemTitle>
                  <ItemDescription className="truncate">
                    {member.user?.email}
                  </ItemDescription>
                </ItemContent>
                <ItemActions>
                  <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground capitalize">
                    {member.role}
                  </span>
                </ItemActions>
              </Item>
            ))}
          </ItemGroup>
        </CardContent>
      </Card>
    </div>
  );
}

function MembersSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-4 w-64" />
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
    <div className="mx-auto w-full max-w-3xl">
      <Suspense fallback={<MembersSkeleton />}>
        <MembersSettings params={params} />
      </Suspense>
    </div>
  );
}
