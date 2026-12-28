"use client";

import { useState, useTransition } from "react";

import {
  createProjectUpdateAction,
  deleteProjectUpdateAction,
} from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { GenericAvatar } from "@/components/generic-avatar";
import { InlineDeleteConfirmation } from "@/components/inline-delete-confirmation";
import { Button } from "@/components/shadcn-ui/button";
import { Textarea } from "@/components/shadcn-ui/textarea";
import { formatTimestampDate } from "@/lib/date";
import { PROJECT_HEALTH } from "@/lib/project-health";
import { cn } from "@/lib/utils";

// Project updates — the lead's running narrative with an honest health
// marker. Newest first IS the pinning: no pin flags, no ordering columns.
// The composer asks for the marker first because health is the headline;
// the body is the evidence.

type Update = {
  id: string;
  health: "on_track" | "at_risk" | "off_track";
  body: string;
  createdAt: Date;
  authorId: string | null;
  authorName: string | null;
};

export function ProjectUpdates({
  workspaceSlug,
  projectId,
  updates,
  hasMore = false,
  canPost,
  currentUserId,
}: {
  workspaceSlug: string;
  projectId: string;
  updates: Update[];
  hasMore?: boolean;
  canPost: boolean;
  currentUserId: string;
}) {
  const [health, setHealth] =
    useState<(typeof PROJECT_HEALTH)[number]["value"]>("on_track");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function post() {
    startTransition(async () => {
      const result = await createProjectUpdateAction(workspaceSlug, {
        projectId,
        health,
        body,
      });
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      setBody("");
      setError(null);
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Updates</h2>
      {canPost ? (
        <div className="space-y-2 rounded-md border p-3">
          <fieldset className="flex gap-1.5">
            <legend className="sr-only">Health</legend>
            {PROJECT_HEALTH.map((h) => (
              <button
                key={h.value}
                type="button"
                aria-pressed={health === h.value}
                onClick={() => setHealth(h.value)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  health === h.value
                    ? "border-foreground/30 bg-accent"
                    : "text-muted-foreground hover:bg-accent/50",
                )}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: h.color }}
                  aria-hidden
                />
                {h.label}
              </button>
            ))}
          </fieldset>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="How is the project going?"
            rows={2}
            aria-label="Project update"
          />
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button
              size="sm"
              onClick={post}
              disabled={isPending || !body.trim()}
            >
              {isPending ? "Posting…" : "Post update"}
            </Button>
          </div>
        </div>
      ) : null}
      {updates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No updates yet — the project&apos;s story starts with the first one.
        </p>
      ) : (
        <ul className="space-y-3">
          {updates.map((update) => {
            const marker = PROJECT_HEALTH.find(
              (h) => h.value === update.health,
            );
            return (
              <li key={update.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <GenericAvatar name={update.authorName ?? "?"} />
                    <span>{update.authorName ?? "Former member"}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={update.createdAt.toISOString()}>
                      {formatTimestampDate(update.createdAt)}
                    </time>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 text-xs">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: marker?.color }}
                        aria-hidden
                      />
                      {marker?.label}
                    </span>
                    {update.authorId === currentUserId ? (
                      <UpdateDeleteControl
                        workspaceSlug={workspaceSlug}
                        updateId={update.id}
                      />
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 text-sm whitespace-pre-wrap">
                  {update.body}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {hasMore ? (
        <p className="text-xs text-muted-foreground">
          Showing the {updates.length} most recent updates.
        </p>
      ) : null}
    </section>
  );
}

// Per-update delete control: two-step inline confirmation with its own
// pending and error state, matching the comment-delete pattern.
function UpdateDeleteControl({
  workspaceSlug,
  updateId,
}: {
  workspaceSlug: string;
  updateId: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <span className="inline-flex items-center gap-1">
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
      <InlineDeleteConfirmation
        size="xs"
        confirming={confirming}
        onConfirmingChange={setConfirming}
        isPending={isPending}
        onConfirm={() => {
          setError(null);
          startTransition(async () => {
            const result = await deleteProjectUpdateAction(
              workspaceSlug,
              updateId,
            );
            if ("error" in result) {
              setError(result.error);
              setConfirming(false);
            }
          });
        }}
      />
    </span>
  );
}
