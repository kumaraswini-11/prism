"use client";

import { MoreHorizontal } from "lucide-react";
import Link from "next/link";

import { GenericAvatar } from "@/components/generic-avatar";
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

export type BoardMovePosition = "top" | "bottom";

export type BoardCardData = {
  id: string;
  number: number;
  orderKey: string;
  title: string;
  priority: number;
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

  return (
    <div className="group rounded-md border bg-card shadow-xs">
      <div className="flex items-start gap-1 p-2.5">
        <div className="min-w-0 flex-1">
          <Link
            href={
              `/${workspaceSlug}/issues/${issue.teamKey}-${issue.number}` as import("next").Route
            }
            draggable={false}
            className="block rounded-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="text-xs text-muted-foreground tabular-nums">
              {issue.teamKey}-{issue.number}
            </span>
            <span className="mt-0.5 block text-sm leading-snug font-medium">
              {issue.title}
            </span>
          </Link>
          <div className="mt-1.5 flex items-center gap-1.5">
            {issue.labels.slice(0, 2).map((label) => (
              <span
                key={label.id}
                className="rounded-full border px-1.5 py-px text-xs leading-4"
                style={{ color: label.color, borderColor: label.color }}
              >
                {label.name}
              </span>
            ))}
            <span className="ml-auto flex items-center">
              {issue.assigneeId ? (
                <GenericAvatar
                  name={issue.assigneeName ?? "?"}
                  src={issue.assigneeImage ?? undefined}
                  className="size-4"
                />
              ) : null}
            </span>
          </div>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Actions for ${issue.teamKey}-${issue.number}`}
                className="mr-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 focus-visible:opacity-100"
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
    </div>
  );
}
