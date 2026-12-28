import { CircleCheck, Inbox } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import type { IssueRow } from "@/features/issue/components/issue-list";
import { IssueListRow } from "@/features/issue/components/issue-list";
import { WORKFLOW_CATEGORY_LABELS } from "@/lib/workflow-categories";

// My Work groups by state CATEGORY, not state — states are per-team data,
// so state-level grouping across teams would repeat "In Progress" once per
// team and fragment the execution reading. The order is curated for focus
// rather than pipeline order: what is in flight first, what is merely
// imagined last. Group headers carry no state icon deliberately — a
// category has no honest single color across teams.
const FOCUS_ORDER = ["started", "unstarted", "backlog", "triage"] as const;

function rowHref(workspaceSlug: string, issue: IssueRow) {
  return `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}` as Route;
}

export function MyWorkAssignedList({
  issues,
  hasMore = false,
  workspaceSlug,
}: {
  issues: IssueRow[];
  hasMore?: boolean;
  workspaceSlug: string;
}) {
  if (issues.length === 0) {
    // The earned empty state — positive, not an error. Terminal categories
    // never reach this list, so "nothing on your plate" is the literal truth.
    return (
      <EmptyState
        icon={CircleCheck}
        title="Nothing on your plate"
        description="No open issues are assigned to you across any team in this workspace."
        action={
          <Link
            href={`/${workspaceSlug}` as Route}
            className="text-sm text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
          >
            Browse the workspace
          </Link>
        }
      />
    );
  }

  const byCategory = new Map<string, IssueRow[]>();
  for (const issue of issues) {
    const rows = byCategory.get(issue.stateCategory) ?? [];
    rows.push(issue);
    byCategory.set(issue.stateCategory, rows);
  }
  const groups = FOCUS_ORDER.filter((c) => byCategory.has(c)).map((c) => ({
    category: c,
    rows: byCategory.get(c) ?? [],
  }));

  return (
    <div className="flex flex-col gap-6 pb-8">
      {groups.map((group) => (
        <section key={group.category}>
          <header className="flex items-center gap-2 px-3 pb-1.5">
            <h2 className="text-sm font-medium">
              {WORKFLOW_CATEGORY_LABELS[
                group.category as keyof typeof WORKFLOW_CATEGORY_LABELS
              ] ?? group.category}
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {group.rows.length}
            </span>
          </header>
          <ul className="border-t">
            {group.rows.map((issue) => (
              <IssueListRow
                key={issue.id}
                issue={issue}
                href={rowHref(workspaceSlug, issue)}
              />
            ))}
          </ul>
        </section>
      ))}
      {hasMore ? (
        <p className="px-3 text-xs text-muted-foreground">
          Showing the first {issues.length} highest-priority open issues —
          filter or search inside teams to see older assigned work.
        </p>
      ) : null}
    </div>
  );
}

export function MyWorkCreatedList({
  issues,
  workspaceSlug,
}: {
  issues: IssueRow[];
  workspaceSlug: string;
}) {
  if (issues.length === 0) {
    return (
      <EmptyState
        icon={Inbox}
        title="Nothing created yet"
        description="Issues you report will land here, newest first — the quickest way back to what you filed."
      />
    );
  }
  return (
    <div className="pb-8">
      <ul className="border-t">
        {issues.map((issue) => (
          <IssueListRow
            key={issue.id}
            issue={issue}
            href={rowHref(workspaceSlug, issue)}
          />
        ))}
      </ul>
      {issues.length === 50 ? (
        <p className="px-3 pt-3 text-xs text-muted-foreground">
          Showing the 50 most recent — older reported issues stay findable
          through their teams.
        </p>
      ) : null}
    </div>
  );
}
