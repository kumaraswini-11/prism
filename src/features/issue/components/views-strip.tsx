"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useTransition } from "react";

import { deleteViewAction } from "@/app/(workspace)/[workspaceSlug]/teams/actions";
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
  if (views.length === 0) {
    return null;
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
                disabled={isPending}
                className="mr-1 hidden rounded-sm p-0.5 text-muted-foreground/70 group-hover:inline-flex hover:text-destructive"
                onClick={() => {
                  if (
                    !window.confirm(
                      `Delete the view "${view.name}"? Everyone in the team loses it.`,
                    )
                  ) {
                    return;
                  }
                  startTransition(async () => {
                    await deleteViewAction(workspaceSlug, view.id);
                  });
                }}
              >
                <X className="size-3" aria-hidden />
              </button>
            ) : null}
          </span>
        );
      })}
    </div>
  );
}
