import { Inbox, ListFilter } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { EmptyState } from "@/components/empty-state";
import { GenericAvatar } from "@/components/generic-avatar";
import type { getTeamIssues } from "@/data/issue";
import { PriorityIcon } from "@/features/issue/components/priority-icon";
import { StateIcon } from "@/features/issue/components/state-icon";
import { LabelBadge } from "@/features/label/components/label-badge";
import { formatDateShort } from "@/lib/date";
import {
  WORKFLOW_CATEGORY_ORDER,
  type WorkflowCategory,
} from "@/lib/workflow-categories";

export type IssueRow = Awaited<
  ReturnType<typeof getTeamIssues>
>["items"][number];

function dueDateLabel(dueDate: string | null): string | null {
  return dueDate ? formatDateShort(dueDate) : null;
}

// The dense row is the unit of work scanning: priority, state, identifier,
// title, labels, assignee, due date — one line, everything glanceable,
// nothing decorative. The whole row is the link to the canonical detail.
export function IssueListRow({
  issue,
  href,
}: {
  issue: IssueRow;
  href: string;
}) {
  const due = dueDateLabel(issue.dueDate);
  return (
    <li>
      <Link
        href={href as Route}
        className="flex h-9 items-center gap-2.5 border-b px-3 text-sm transition-colors hover:bg-accent/50"
      >
        <PriorityIcon priority={issue.priority} />
        <StateIcon category={issue.stateCategory} color={issue.stateColor} />
        <span className="w-16 shrink-0 text-xs text-muted-foreground tabular-nums">
          {issue.teamKey}-{issue.number}
        </span>
        <span className="min-w-0 flex-1 truncate font-medium">
          {issue.title}
        </span>
        {issue.labels.length > 0 ? (
          <span className="hidden shrink-0 items-center gap-1 md:flex">
            {issue.labels.map((label) => (
              <LabelBadge
                key={label.id}
                name={label.name}
                color={label.color}
              />
            ))}
          </span>
        ) : null}
        {due ? (
          <span className="shrink-0 text-xs text-muted-foreground">{due}</span>
        ) : null}
        <span className="flex w-6 shrink-0 justify-end">
          {issue.assigneeId ? (
            <GenericAvatar
              name={issue.assigneeName ?? "?"}
              src={issue.assigneeImage ?? undefined}
              size="xs"
            />
          ) : null}
        </span>
      </Link>
    </li>
  );
}

// Issues grouped by workflow state in pipeline order — the scan shape
// Linear proved. Groups derive from the rows themselves, so the same list
// works for a single team or a cross-team project view. Groups with no
// issues collapse away entirely; an empty board gets one honest empty
// state, not twenty empty groups.
export function IssueList({
  issues,
  workspaceSlug,
  filtered = false,
  stateCounts,
}: {
  issues: IssueRow[];
  workspaceSlug: string;
  filtered?: boolean;
  stateCounts?: Record<string, number>;
}) {
  if (issues.length === 0) {
    // Honesty in emptiness: a filtered void is not the same fact as an
    // empty team — the copy must say which one the user is looking at.
    return filtered ? (
      <EmptyState
        icon={ListFilter}
        title="No issues match these filters"
        description="Try widening the selection or clearing a filter — the combination is too narrow."
      />
    ) : (
      <EmptyState
        icon={Inbox}
        title="No issues yet"
        description="Issues will appear here, grouped by where they are in the workflow."
      />
    );
  }

  const byState = new Map<
    string,
    { name: string; color: string; category: string; rows: IssueRow[] }
  >();
  for (const issue of issues) {
    const group = byState.get(issue.stateId) ?? {
      name: issue.stateName,
      color: issue.stateColor,
      category: issue.stateCategory,
      rows: [],
    };
    group.rows.push(issue);
    byState.set(issue.stateId, group);
  }
  const groups = [...byState.entries()].sort(
    (a, b) =>
      (WORKFLOW_CATEGORY_ORDER.indexOf(a[1].category as WorkflowCategory) + 1 ||
        99) -
      (WORKFLOW_CATEGORY_ORDER.indexOf(b[1].category as WorkflowCategory) + 1 ||
        99),
  );

  return (
    <div className="flex flex-col gap-6 pb-8">
      {groups.map(([stateId, group]) => (
        <section key={stateId}>
          <header className="flex items-center gap-2 px-3 pb-1.5">
            <StateIcon category={group.category} color={group.color} />
            <h2 className="text-sm font-medium">{group.name}</h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {stateCounts?.[stateId] !== undefined &&
              stateCounts[stateId] !== group.rows.length
                ? `${group.rows.length} of ${stateCounts[stateId]}`
                : group.rows.length}
            </span>
          </header>
          <ul className="border-t">
            {group.rows.map((issue) => (
              <IssueListRow
                key={issue.id}
                issue={issue}
                href={
                  `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}` as Route
                }
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
