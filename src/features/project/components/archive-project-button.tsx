"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  archiveProjectAction,
  unarchiveProjectAction,
} from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { useActionMutation } from "@/hooks/use-action-mutation";

// Archive, not delete: the project drops out of every list and picker, its
// issues keep their project link, and the direct URL still resolves. The
// confirmation copy names those consequences honestly rather than borrowing
// delete's severity.
export function ArchiveProjectButton({
  workspaceSlug,
  projectId,
  projectName,
}: {
  workspaceSlug: string;
  projectId: string;
  projectName: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { error, isPending, run, clearError } = useActionMutation({
    refreshOnSuccess: false,
  });

  function confirm() {
    run(
      () => archiveProjectAction(workspaceSlug, projectId),
      () => {
        setOpen(false);
        router.push(`/${workspaceSlug}/projects` as Route);
      },
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) clearError();
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline" size="sm">
            Archive
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Archive {projectName}?</DialogTitle>
          <DialogDescription>
            The project disappears from the sidebar, project lists, and pickers.
            Its issues keep their project link and stay exactly where they are —
            nothing is deleted.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
          <Button onClick={confirm} disabled={isPending}>
            {isPending ? "Archiving…" : "Archive project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// The reverse path, surfaced where the archive happened — restore must be
// as discoverable as the action that hid the project, or archive becomes
// a one-way door in practice.
export function UnarchiveProjectButton({
  workspaceSlug,
  projectId,
}: {
  workspaceSlug: string;
  projectId: string;
}) {
  const { error, isPending, run } = useActionMutation();

  function confirm() {
    run(() => unarchiveProjectAction(workspaceSlug, projectId));
  }

  return (
    <div className="flex items-center gap-2">
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        onClick={confirm}
        disabled={isPending}
      >
        {isPending ? "Restoring…" : "Restore project"}
      </Button>
    </div>
  );
}
