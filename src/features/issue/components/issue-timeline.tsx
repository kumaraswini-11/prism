"use client";

import { formatDistanceToNow } from "date-fns";
import { useState, useTransition } from "react";

import {
  createCommentAction,
  deleteCommentAction,
} from "@/app/(workspace)/[workspaceSlug]/issues/actions";
import { GenericAvatar } from "@/components/generic-avatar";
import { InlineDeleteConfirmation } from "@/components/inline-delete-confirmation";
import { Button } from "@/components/shadcn-ui/button";
import { Textarea } from "@/components/shadcn-ui/textarea";
import { describeEvent } from "@/features/activity/describe-event";

export type TimelineEvent = {
  kind: "event";
  id: string;
  actorName: string | null;
  actorImage: string | null;
  action: string;
  metadata: unknown;
  createdAt: Date;
};

export type TimelineComment = {
  kind: "comment";
  id: string;
  authorId: string | null;
  authorName: string | null;
  authorImage: string | null;
  body: string;
  createdAt: Date;
};

// Relative timestamps render with suppressHydrationWarning: server and
// client format the same instant at slightly different "now"s, and a
// minute boundary crossing between them is clock skew, not a mismatch
// worth tearing down the tree for — the documented React escape hatch,
// scoped to exactly these two elements.
// One stream, two provenances (D11): audit events render as quiet single
// lines, comments as full cards. The composer is honest about what it does
// — a comment, posted, with no formatting promises the format can't keep.
export function IssueTimeline({
  workspaceSlug,
  issueId,
  entries,
  hasMoreComments = false,
  currentUserId,
}: {
  workspaceSlug: string;
  issueId: string;
  entries: (TimelineEvent | TimelineComment)[];
  hasMoreComments?: boolean;
  currentUserId: string;
}) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function post() {
    if (body.trim().length === 0) {
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await createCommentAction(workspaceSlug, {
        issueId,
        body,
      });
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setBody("");
    });
  }

  return (
    <div className="space-y-4 py-4 pb-8">
      <h2 className="text-sm font-medium text-muted-foreground">Activity</h2>
      <ol className="space-y-3">
        {entries.map((entry) =>
          entry.kind === "comment" ? (
            <li key={`c-${entry.id}`} className="rounded-md border p-3">
              <div className="flex items-center gap-2 pb-2">
                <GenericAvatar
                  name={entry.authorName ?? "?"}
                  src={entry.authorImage ?? undefined}
                  size="sm"
                />
                <span className="text-sm font-medium">
                  {entry.authorName ?? "A former member"}
                </span>
                <time
                  suppressHydrationWarning
                  dateTime={entry.createdAt.toISOString()}
                  className="text-xs text-muted-foreground"
                >
                  {formatDistanceToNow(entry.createdAt, { addSuffix: true })}
                </time>
                {entry.authorId === currentUserId ? (
                  <CommentDeleteControl
                    workspaceSlug={workspaceSlug}
                    commentId={entry.id}
                  />
                ) : null}
              </div>
              <p className="text-sm whitespace-pre-wrap">{entry.body}</p>
            </li>
          ) : (
            <li key={`e-${entry.id}`} className="flex flex-col gap-0.5 text-sm">
              {describeEvent({
                action: entry.action,
                metadata: entry.metadata,
              }).map((phrase) => (
                <p
                  key={`${entry.id}-${phrase}`}
                  className="text-muted-foreground"
                >
                  <span className="font-medium text-foreground">
                    {entry.actorName ?? "A former member"}
                  </span>{" "}
                  {phrase}{" "}
                  <time
                    suppressHydrationWarning
                    dateTime={entry.createdAt.toISOString()}
                    className="text-xs"
                  >
                    {formatDistanceToNow(entry.createdAt, { addSuffix: true })}
                  </time>
                </p>
              ))}
            </li>
          ),
        )}
      </ol>

      {hasMoreComments ? (
        <p className="text-xs text-muted-foreground">
          Showing the earliest 200 comments on this issue.
        </p>
      ) : null}

      <div className="space-y-2">
        <Textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Write a comment…"
          rows={3}
          aria-label="Write a comment"
        />
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end">
          <Button
            size="sm"
            disabled={isPending || body.trim().length === 0}
            onClick={post}
          >
            {isPending ? "Posting…" : "Comment"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Per-comment delete control: two-step inline confirmation (the shared
// low-blast-radius pattern) with its own pending and error state, so a
// failed delete is reported next to the comment it failed on.
function CommentDeleteControl({
  workspaceSlug,
  commentId,
}: {
  workspaceSlug: string;
  commentId: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <span className="ml-auto inline-flex items-center gap-1">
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
            const result = await deleteCommentAction(workspaceSlug, commentId);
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
