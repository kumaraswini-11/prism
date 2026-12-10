"use client";

import { useState, useTransition } from "react";

import {
  createProjectUpdateAction,
  deleteProjectUpdateAction,
} from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { GenericAvatar } from "@/components/generic-avatar";
import { Button } from "@/components/shadcn-ui/button";
import { Textarea } from "@/components/shadcn-ui/textarea";

// Project updates — the lead's running narrative with an honest health
// marker. Newest first IS the pinning: no pin flags, no ordering columns.
// The composer asks for the marker first because health is the headline;
// the body is the evidence.
const HEALTH = [
  { value: "on_track", label: "On track", color: "#10b981" },
  { value: "at_risk", label: "At risk", color: "#f59e0b" },
  { value: "off_track", label: "Off track", color: "#ef4444" },
] as const;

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
  canPost,
  currentUserId,
}: {
  workspaceSlug: string;
  projectId: string;
  updates: Update[];
  canPost: boolean;
  currentUserId: string;
}) {
  const [health, setHealth] =
    useState<(typeof HEALTH)[number]["value"]>("on_track");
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

  function remove(id: string) {
    startTransition(async () => {
      await deleteProjectUpdateAction(workspaceSlug, id);
    });
  }

  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">Updates</h2>
      {canPost ? (
        <div className="space-y-2 rounded-md border p-3">
          <div className="flex gap-1.5">
            {HEALTH.map((h) => (
              <button
                key={h.value}
                type="button"
                onClick={() => setHealth(h.value)}
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                  health === h.value
                    ? "border-foreground/30 bg-accent"
                    : "text-muted-foreground hover:bg-accent/50"
                }`}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: h.color }}
                  aria-hidden
                />
                {h.label}
              </button>
            ))}
          </div>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="How is the project going?"
            rows={2}
          />
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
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
            const marker = HEALTH.find((h) => h.value === update.health);
            return (
              <li key={update.id} className="rounded-md border p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <GenericAvatar name={update.authorName ?? "?"} />
                    <span>{update.authorName ?? "Former member"}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={update.createdAt.toISOString()}>
                      {update.createdAt.toLocaleDateString()}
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
                      <button
                        type="button"
                        onClick={() => remove(update.id)}
                        className="text-xs text-muted-foreground hover:text-destructive"
                        aria-label="Delete update"
                      >
                        Delete
                      </button>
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
    </section>
  );
}
