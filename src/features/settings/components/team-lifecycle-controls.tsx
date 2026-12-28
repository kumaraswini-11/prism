"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  deleteTeamAction,
  setTeamArchivedAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/teams/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import { SettingsActionRow } from "@/features/settings/components/settings-action-row";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";

export function TeamLifecycleControls({
  slug,
  team,
  isOnlyTeam,
  canUpdate,
  canDelete,
}: {
  slug: string;
  team: {
    id: string;
    key: string;
    archivedAt: Date | null;
    issueCount: number;
    name: string;
  };
  isOnlyTeam: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const router = useRouter();
  const { error, isPending, run } = useSettingsAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const archived = Boolean(team.archivedAt);
  const deleteBlockedReason = isOnlyTeam
    ? "A workspace always needs at least one team."
    : team.issueCount > 0
      ? `Delete becomes available after this team's ${team.issueCount} issue${team.issueCount === 1 ? "" : "s"} move or delete.`
      : null;
  return (
    <div className="flex flex-col gap-4">
      {canUpdate ? (
        <SettingsActionRow
          title={archived ? "Unarchive team" : "Archive team"}
          description={
            archived
              ? "Make this team available for new work again."
              : "Hide this team from active navigation and block new issues and cycles. Existing work remains available for cleanup, and these settings stay editable so the team can be maintained or unarchived."
          }
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() =>
              run(() => setTeamArchivedAction(slug, team.id, !archived))
            }
          >
            {archived ? "Unarchive team" : "Archive team"}
          </Button>
        </SettingsActionRow>
      ) : null}

      {canDelete ? (
        <SettingsActionRow
          title="Delete team"
          description="Permanently remove an empty team and its workflow configuration. This cannot be undone."
          detail={deleteBlockedReason}
          destructive
        >
          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={isPending || Boolean(deleteBlockedReason)}
            onClick={() => setConfirmingDelete(true)}
          >
            Delete team
          </Button>
        </SettingsActionRow>
      ) : null}

      <Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {team.name}?</DialogTitle>
            <DialogDescription>
              This permanently removes the empty team and its workflow
              configuration. This cannot be undone.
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
              onClick={() => setConfirmingDelete(false)}
            >
              Keep team
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() =>
                run(
                  () => deleteTeamAction(slug, team.id),
                  () => {
                    setConfirmingDelete(false);
                    router.push(
                      `/${slug}/settings/teams` as Parameters<
                        typeof router.push
                      >[0],
                    );
                  },
                )
              }
            >
              {isPending ? "Deleting…" : "Delete team"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
