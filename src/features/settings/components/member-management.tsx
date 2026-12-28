"use client";

import { MoreHorizontal } from "lucide-react";
import { useState } from "react";

import {
  cancelInvitationAction,
  removeMemberAction,
  resendInvitationAction,
  updateMemberRoleAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/members/actions";
import { GenericAvatar } from "@/components/generic-avatar";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemMedia,
  ItemTitle,
} from "@/components/shadcn-ui/item";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import { hasRole, parseRoleList, WORKSPACE_ROLES } from "@/lib/permissions";

type MemberRow = {
  id: string;
  userId: string;
  name: string;
  email: string | null;
  image: string | null;
  role: string;
};

type InvitationRow = {
  id: string;
  email: string;
  role: string;
};

export function MemberRows({
  slug,
  members,
  currentUserId,
  currentRole,
  canUpdate,
  canRemove,
}: {
  slug: string;
  members: MemberRow[];
  currentUserId: string;
  currentRole: string | null;
  canUpdate: boolean;
  canRemove: boolean;
}) {
  const { error, isPending, run } = useSettingsAction();
  const [memberPendingRemoval, setMemberPendingRemoval] =
    useState<MemberRow | null>(null);
  const canGrantOwner = hasRole(currentRole, "owner");
  const roles = canGrantOwner
    ? WORKSPACE_ROLES
    : WORKSPACE_ROLES.filter((role) => role !== "owner");
  return (
    <>
      <ItemGroup>
        {members.map((member) => {
          const self = member.userId === currentUserId;
          const memberRoles = parseRoleList(member.role);
          const memberIsOwner = memberRoles.includes("owner");
          // Static Prism roles are mutually exclusive in product terms, but
          // the plugin stores lists. The edit control starts at the highest
          // list entry rather than ever comparing the raw string by equality.
          const currentValue = memberIsOwner
            ? "owner"
            : memberRoles.includes("admin")
              ? "admin"
              : "member";
          const canEditThisRole =
            canUpdate && (canGrantOwner || !memberIsOwner);
          const canRemoveThisMember =
            canRemove && !self && (canGrantOwner || !memberIsOwner);
          return (
            <Item key={member.id} size="sm">
              <ItemMedia>
                <GenericAvatar
                  name={member.name}
                  src={member.image ?? undefined}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle className="truncate">
                  {member.name}
                  {self ? " (you)" : ""}
                </ItemTitle>
                {member.email ? (
                  <ItemDescription className="truncate">
                    {member.email}
                  </ItemDescription>
                ) : null}
              </ItemContent>
              <ItemActions>
                {canEditThisRole ? (
                  <Select
                    value={currentValue}
                    disabled={isPending}
                    onValueChange={(role) =>
                      run(() =>
                        updateMemberRoleAction(slug, {
                          memberId: member.id,
                          role,
                        }),
                      )
                    }
                  >
                    <SelectTrigger
                      aria-label={`Role for ${member.name}`}
                      className="w-28 capitalize"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((role) => (
                        <SelectItem
                          key={role}
                          value={role}
                          className="capitalize"
                        >
                          {role}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="rounded-full border px-2 py-0.5 text-xs text-muted-foreground capitalize">
                    {memberRoles.join(", ")}
                  </span>
                )}
                {canRemoveThisMember ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Manage ${member.name}`}
                          disabled={isPending}
                        />
                      }
                    >
                      <MoreHorizontal className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={() => setMemberPendingRemoval(member)}
                      >
                        Remove from workspace
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  // The trailing slot stays occupied even when a row has no
                  // menu (your own row, owners) — otherwise the role control
                  // shifts sideways row-to-row and the column misaligns.
                  <span aria-hidden className="size-8 shrink-0" />
                )}
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
      <Dialog
        open={memberPendingRemoval !== null}
        onOpenChange={(open) => {
          if (!open) setMemberPendingRemoval(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {memberPendingRemoval?.name}?</DialogTitle>
            <DialogDescription>
              They lose access to this workspace immediately. You can invite
              them again later, but their team memberships are not preserved.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setMemberPendingRemoval(null)}
            >
              Keep member
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending || !memberPendingRemoval}
              onClick={() => {
                if (!memberPendingRemoval) return;
                run(
                  () => removeMemberAction(slug, memberPendingRemoval.id),
                  () => setMemberPendingRemoval(null),
                );
              }}
            >
              {isPending ? "Removing…" : "Remove member"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}

export function PendingInvitationRows({
  slug,
  invitations,
  canResend,
  canCancel,
}: {
  slug: string;
  invitations: InvitationRow[];
  canResend: boolean;
  canCancel: boolean;
}) {
  const { error, isPending, run } = useSettingsAction();
  return (
    <>
      <ItemGroup>
        {invitations.map((invitation) => (
          <Item key={invitation.id} size="sm">
            <ItemMedia>
              <GenericAvatar name={invitation.email} />
            </ItemMedia>
            <ItemContent>
              <ItemTitle className="truncate">{invitation.email}</ItemTitle>
            </ItemContent>
            <ItemActions>
              <span className="text-xs text-muted-foreground capitalize">
                {invitation.role} — pending
              </span>
              {canResend || canCancel ? (
                <>
                  {canResend ? (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        run(() =>
                          resendInvitationAction(slug, {
                            invitationId: invitation.id,
                            email: invitation.email,
                            role: invitation.role,
                          }),
                        )
                      }
                    >
                      Resend
                    </Button>
                  ) : null}
                  {canCancel ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={isPending}
                      onClick={() =>
                        run(() => cancelInvitationAction(slug, invitation.id))
                      }
                    >
                      Cancel
                    </Button>
                  ) : null}
                </>
              ) : null}
            </ItemActions>
          </Item>
        ))}
      </ItemGroup>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </>
  );
}
