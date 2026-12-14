"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await archiveProjectAction(workspaceSlug, projectId);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setOpen(false);
      router.push(`/${workspaceSlug}/projects` as import("next").Route);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await unarchiveProjectAction(workspaceSlug, projectId);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      router.refresh();
    });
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
