"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { deleteProjectAction } from "@/app/(workspace)/[workspaceSlug]/projects/actions";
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

// Delete with honest consequences in the copy: the issues are detached,
// not destroyed — the user deserves to know exactly what happens to their
// work before they confirm. Archive stays the gentler default; delete is
// for projects that should never have existed.
export function DeleteProjectButton({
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
      () => deleteProjectAction(workspaceSlug, projectId),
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
          <Button variant="outline" size="sm" className="text-destructive" />
        }
      >
        Delete
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {projectName}?</DialogTitle>
          <DialogDescription>
            The project and its status updates are removed permanently. Its
            issues are <strong>not</strong> deleted — they are detached and keep
            existing without a project. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={isPending}>
            {isPending ? "Deleting…" : "Delete project"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
