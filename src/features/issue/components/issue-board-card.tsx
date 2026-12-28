"use client";

import { Calendar, MoreHorizontal } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";

import { GenericAvatar } from "@/components/generic-avatar";
import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import { PriorityIcon } from "@/features/issue/components/priority-icon";
import { LabelBadge } from "@/features/label/components/label-badge";
import { formatDateShort } from "@/lib/date";

export type BoardMovePosition = "top" | "bottom";

export type BoardCardData = {
  id: string;
  number: number;
  orderKey: string;
  title: string;
  priority: number;
  estimate?: number | null;
  dueDate?: string | null;
  teamKey: string;
  stateId: string;
  stateCategory: string;
  stateColor: string;
  assigneeId: string | null;
  assigneeName: string | null;
  assigneeImage: string | null;
  labels: { id: string; name: string; color: string }[];
};

export type BoardStateColumn = {
  id: string;
  name: string;
  color: string;
  category: string;
};

const MAX_VISIBLE_LABELS = 2;

// The domain card: issue content plus the move-to menu — the keyboard and
// assistive-technology path for every move drag can perform (Atlassian's
// a11y guidance: visible controls are the required alternative outcome
// path). Drag mechanics live in the kanban primitive; this component knows
// nothing about them.
export function IssueBoardCard({
  issue,
  states,
  workspaceSlug,
  onMove,
}: {
  issue: BoardCardData;
  states: BoardStateColumn[];
  workspaceSlug: string;
  onMove: (
    issueId: string,
    targetStateId: string,
    position: BoardMovePosition,
  ) => void;
}) {
  const otherStates = states.filter((state) => state.id !== issue.stateId);
  const visibleLabels = issue.labels.slice(0, MAX_VISIBLE_LABELS);
  const hiddenLabelCount = issue.labels.length - visibleLabels.length;
  const due = issue.dueDate ? formatDateShort(issue.dueDate) : null;

  return (
    <div className="group relative rounded-lg border bg-card p-3 shadow-xs transition-colors hover:border-foreground/20">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {issue.teamKey}-{issue.number}
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Actions for ${issue.teamKey}-${issue.number}`}
                className="relative z-10 -my-1 -mr-1.5 opacity-60 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100 sm:opacity-0"
              />
            }
          >
            <MoreHorizontal className="size-3.5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => onMove(issue.id, issue.stateId, "top")}
            >
              Move to top of column
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onMove(issue.id, issue.stateId, "bottom")}
            >
              Move to bottom of column
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>Move to state</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                {otherStates.map((state) => (
                  <DropdownMenuItem
                    key={state.id}
                    onClick={() => onMove(issue.id, state.id, "bottom")}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: state.color }}
                    />
                    {state.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <Link
        href={
          `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}` as Route
        }
        draggable={false}
        className="mt-1.5 block rounded-xs text-sm leading-snug font-medium text-card-foreground outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:ring-2 focus-visible:ring-ring"
      >
        {issue.title}
      </Link>
      {visibleLabels.length > 0 ? (
        <div className="mt-2 flex flex-wrap items-center gap-1">
          {visibleLabels.map((label) => (
            <LabelBadge
              key={label.id}
              name={label.name}
              color={label.color}
              className="px-1.5 py-0 text-11 leading-4"
            />
          ))}
          {hiddenLabelCount > 0 ? (
            <Badge
              variant="outline"
              className="px-1.5 py-0 text-11 leading-4 font-normal text-muted-foreground tabular-nums"
            >
              +{hiddenLabelCount}
            </Badge>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-11 text-muted-foreground">
          <PriorityIcon priority={issue.priority} />
          {due ? (
            <span className="flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums">
              <Calendar className="size-3 shrink-0" aria-hidden />
              {due}
            </span>
          ) : null}
          {issue.estimate != null ? (
            <span className="shrink-0 rounded bg-muted/70 px-1.5 py-0.5 text-10 leading-none font-medium tabular-nums">
              {issue.estimate} pts
            </span>
          ) : null}
        </div>
        {issue.assigneeId ? (
          <span className="shrink-0">
            <GenericAvatar
              name={issue.assigneeName ?? "?"}
              src={issue.assigneeImage ?? undefined}
              size="xs"
            />
            <span className="sr-only">
              Assigned to {issue.assigneeName ?? "unknown"}
            </span>
          </span>
        ) : null}
      </div>
    </div>
  );
}
