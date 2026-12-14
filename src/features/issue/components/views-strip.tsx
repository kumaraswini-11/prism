"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { deleteViewAction } from "@/app/(workspace)/[workspaceSlug]/teams/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import { cn } from "@/lib/utils";

export type SavedViewRow = {
  id: string;
  name: string;
  query: string;
};

// The views strip: named bookmarks of URL filter state. A chip is a plain
// link — applying a view IS navigating to its query, so shareability and
// back-button behavior come free. Active state is comparison-based rather
// than a marker param: the truth is the filter state itself, and a view is
// active exactly when the URL matches it.
//
// The delete affordance stays focusable at all times (opacity, never
// display:none) so keyboard users can reach it, and deletion confirms
// through a dialog — a saved view is shared state the whole team loses.
export function ViewsStrip({
  basePath,
  views,
  activeQuery,
  canManage,
  workspaceSlug,
}: {
  basePath: string;
  views: SavedViewRow[];
  activeQuery: string;
  canManage: boolean;
  workspaceSlug: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [pendingDelete, setPendingDelete] = useState<SavedViewRow | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (views.length === 0) {
    return null;
  }

  function confirmDelete() {
    if (!pendingDelete) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await deleteViewAction(workspaceSlug, pendingDelete.id);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setPendingDelete(null);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Link
        href={basePath as import("next").Route}
        className={cn(
          "rounded-md px-2 py-1 text-xs transition-colors",
          activeQuery === ""
            ? "bg-accent font-medium text-foreground"
            : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )}
      >
        All
      </Link>
      {views.map((view) => {
        const active = activeQuery === view.query;
        return (
          <span
            key={view.id}
            className={cn(
              "group inline-flex items-center rounded-md text-xs transition-colors",
              active
                ? "bg-accent font-medium text-foreground"
                : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
            )}
          >
            <Link
              href={`${basePath}${view.query}` as import("next").Route}
              className="px-2 py-1"
            >
              {view.name}
            </Link>
            {canManage ? (
              <button
                type="button"
                aria-label={`Delete view ${view.name}`}
                className="mr-0.5 inline-flex size-6 items-center justify-center rounded-sm text-muted-foreground/70 opacity-0 transition-opacity outline-none group-focus-within:opacity-100 group-hover:opacity-100 hover:text-destructive focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring"
                onClick={() => {
                  setError(null);
                  setPendingDelete(view);
                }}
              >
                <X className="size-3" aria-hidden />
              </button>
            ) : null}
          </span>
        );
      })}

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingDelete(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this view?</DialogTitle>
            <DialogDescription>
              &ldquo;{pendingDelete?.name}&rdquo; will be deleted for everyone
              in the team. This cannot be undone.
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
              disabled={isPending}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={isPending}
              onClick={confirmDelete}
            >
              {isPending ? "Deleting…" : "Delete view"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
