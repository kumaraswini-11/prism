"use client";

import { useState } from "react";

import {
  addTeamMemberAction,
  removeTeamMemberAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/teams/actions";
import { GenericAvatar } from "@/components/generic-avatar";
import { InlineDeleteConfirmation } from "@/components/inline-delete-confirmation";
import { Button } from "@/components/shadcn-ui/button";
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

type TeamMember = {
  teamId: string;
  userId: string;
  name: string;
  email: string | null;
  image: string | null;
};
type WorkspaceMember = {
  userId: string;
  name: string;
  image: string | null;
};

export function TeamMembershipManager({
  slug,
  teamId,
  members,
  workspaceMembers,
  canUpdate,
  canRemove,
}: {
  slug: string;
  teamId: string;
  members: TeamMember[];
  workspaceMembers: WorkspaceMember[];
  canUpdate: boolean;
  canRemove: boolean;
}) {
  const { error, isPending, run } = useSettingsAction();
  const [confirmingUserId, setConfirmingUserId] = useState<string | null>(null);
  const memberIds = new Set(members.map((member) => member.userId));
  const available = workspaceMembers.filter(
    (member) => !memberIds.has(member.userId),
  );
  const [selected, setSelected] = useState("");
  return (
    <div className="flex flex-col gap-3">
      {canUpdate && available.length > 0 ? (
        <div className="flex items-center gap-2">
          <Select
            value={selected}
            onValueChange={(value) => setSelected(value ?? "")}
            items={available.map((member) => ({
              label: member.name,
              value: member.userId,
            }))}
          >
            <SelectTrigger
              aria-label="Workspace member to add"
              className="w-56"
            >
              <SelectValue placeholder="Choose a member" />
            </SelectTrigger>
            <SelectContent>
              {available.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!selected || isPending}
            onClick={() =>
              run(
                () => addTeamMemberAction(slug, { teamId, userId: selected }),
                () => setSelected(""),
              )
            }
          >
            Add to team
          </Button>
        </div>
      ) : null}
      {members.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No one is assigned to this team yet.
        </p>
      ) : (
        <ItemGroup className="rounded-md border">
          {members.map((member) => (
            <Item key={member.userId} size="sm">
              <ItemMedia>
                <GenericAvatar
                  name={member.name}
                  src={member.image ?? undefined}
                />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{member.name}</ItemTitle>
                {member.email ? (
                  <ItemDescription>{member.email}</ItemDescription>
                ) : null}
              </ItemContent>
              {canRemove ? (
                <ItemActions>
                  <InlineDeleteConfirmation
                    confirming={confirmingUserId === member.userId}
                    onConfirmingChange={(confirming) =>
                      setConfirmingUserId(confirming ? member.userId : null)
                    }
                    isPending={isPending}
                    label="Remove"
                    confirmLabel="Confirm remove"
                    onConfirm={() =>
                      run(
                        () =>
                          removeTeamMemberAction(slug, {
                            teamId,
                            userId: member.userId,
                          }),
                        () => setConfirmingUserId(null),
                      )
                    }
                  />
                </ItemActions>
              ) : null}
            </Item>
          ))}
        </ItemGroup>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
