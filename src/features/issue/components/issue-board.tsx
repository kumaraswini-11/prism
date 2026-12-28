"use client";

import { generateKeyBetween } from "fractional-indexing";
import { Plus } from "lucide-react";
import { useCallback, useRef, useState } from "react";

import { reorderIssueAction } from "@/app/(workspace)/[workspaceSlug]/issues/actions";
import { Kanban, type KanbanMoveEvent } from "@/components/kanban/kanban";
import { toast } from "@/components/shadcn-ui/toast";
import {
  type BoardCardData,
  type BoardMovePosition,
  type BoardStateColumn,
  IssueBoardCard,
} from "@/features/issue/components/issue-board-card";
import { StateIcon } from "@/features/issue/components/state-icon";
import { NEW_ISSUE_EVENT } from "@/features/workspace/shortcuts";

// The issue board is a thin domain adapter over the generic kanban
// primitive. It owns everything the primitive deliberately does not:
// ordering semantics (fractional keys in one team keyspace), optimistic
// state, no-op detection, persistence, and rollback. The primitive owns
// drag mechanics and reports positional events — neighbor ids, never keys.
//
// One board, one manual order: cards sort by (orderKey, number) inside
// state-filtered columns. The server generates the SAME key the client
// generates optimistically — the library is deterministic given identical
// inputs, so a confirmed write is a no-op diff. On failure the pre-move
// snapshot is restored wholesale.
function sortByOrder(issues: BoardCardData[]): BoardCardData[] {
  return [...issues].sort((a, b) => {
    if (a.orderKey !== b.orderKey) {
      return a.orderKey < b.orderKey ? -1 : 1;
    }
    return a.number - b.number;
  });
}

export function IssueBoard({
  issues,
  states,
  workspaceSlug,
  stateCounts,
}: {
  issues: BoardCardData[];
  states: BoardStateColumn[];
  workspaceSlug: string;
  stateCounts?: Record<string, number>;
}) {
  const [items, setItems] = useState(() => sortByOrder(issues));
  // Server refreshes replace the prop — optimistic order must yield to
  // confirmed truth, never fight it. Render-phase adjustment (the React
  // docs pattern for prop-derived state), not an effect: the re-render
  // happens before anything paints, so there is no stale-frame flash and
  // no double commit.
  const [prevIssues, setPrevIssues] = useState(issues);
  if (issues !== prevIssues) {
    setPrevIssues(issues);
    setItems(sortByOrder(issues));
  }

  const itemsRef = useRef(items);
  itemsRef.current = items;
  // Track the latest move sequence per issue so a failed older drag never
  // clobbers a newer optimistic move on the same or another card.
  const moveSeqRef = useRef(0);
  const lastMoveByIssueRef = useRef(new Map<string, number>());

  const applyMove = useCallback(
    (
      issueId: string,
      targetStateId: string,
      anchor: { beforeKey: string | null; afterKey: string | null },
    ) => {
      let orderKey: string;
      try {
        orderKey = generateKeyBetween(anchor.beforeKey, anchor.afterKey);
      } catch {
        toast.add({
          title: "Couldn't move the issue",
          description:
            "Those ordering keys collided. Refresh the board or move above/below a different issue.",
        });
        return;
      }

      const previousItem = itemsRef.current.find((item) => item.id === issueId);
      if (!previousItem) return;
      const moveSeq = ++moveSeqRef.current;
      lastMoveByIssueRef.current.set(issueId, moveSeq);

      const rollbackItem = () => {
        if (lastMoveByIssueRef.current.get(issueId) !== moveSeq) return;
        setItems((current) =>
          current.map((item) => (item.id === issueId ? previousItem : item)),
        );
      };

      setItems((current) =>
        current.map((item) =>
          item.id === issueId
            ? { ...item, stateId: targetStateId, orderKey }
            : item,
        ),
      );

      reorderIssueAction(workspaceSlug, {
        issueId,
        stateId: targetStateId,
        beforeKey: anchor.beforeKey,
        afterKey: anchor.afterKey,
      })
        .then((result) => {
          if ("error" in result && result.error) {
            rollbackItem();
            toast.add({
              title: "Couldn't move the issue",
              description:
                typeof result.error === "string"
                  ? result.error
                  : "The move was not saved.",
            });
          }
        })
        .catch(() => {
          rollbackItem();
          toast.add({
            title: "Couldn't move the issue",
            description: "Network error — the move was not saved.",
          });
        });
    },
    [workspaceSlug],
  );

  // Positional events from the primitive resolve through the same path as
  // menu moves: neighbor ids → neighbor keys → optimistic write.
  const handleMove = useCallback(
    (event: KanbanMoveEvent) => {
      const keyOf = (id: string | null) =>
        id === null
          ? null
          : (itemsRef.current.find((item) => item.id === id)?.orderKey ?? null);
      const beforeKey = keyOf(event.beforeItemId);
      const afterKey = keyOf(event.afterItemId);

      // No-op guard: simulate the ordering and compare — position noise in
      // the audit log is a real cost, and drops that change nothing visible
      // must not write.
      let orderKey: string;
      try {
        orderKey = generateKeyBetween(beforeKey, afterKey);
      } catch {
        toast.add({
          title: "Couldn't move the issue",
          description:
            "Those ordering keys collided. Refresh the board or move above/below a different issue.",
        });
        return;
      }
      const simulated = itemsRef.current.map((item) =>
        item.id === event.itemId
          ? { ...item, stateId: event.columnId, orderKey }
          : item,
      );
      const sequence = (list: BoardCardData[]) =>
        sortByOrder(list)
          .map((item) => `${item.stateId}:${item.id}`)
          .join("|");
      if (sequence(itemsRef.current) === sequence(simulated)) {
        return;
      }
      applyMove(event.itemId, event.columnId, { beforeKey, afterKey });
    },
    [applyMove],
  );

  // The move-to menu path — top/bottom of a column, keyboard-operable.
  // Same write path as drag: positional intent → key anchor → applyMove.
  const moveToPosition = useCallback(
    (issueId: string, targetStateId: string, position: BoardMovePosition) => {
      const column = sortByOrder(
        itemsRef.current.filter(
          (item) => item.stateId === targetStateId && item.id !== issueId,
        ),
      );
      const anchor =
        position === "top"
          ? { beforeKey: null, afterKey: column[0]?.orderKey ?? null }
          : {
              beforeKey: column[column.length - 1]?.orderKey ?? null,
              afterKey: null,
            };
      applyMove(issueId, targetStateId, anchor);
    },
    [applyMove],
  );

  return (
    <Kanban
      className="min-h-0 flex-1"
      columnClassName="w-72"
      columns={states}
      items={items}
      columnOf={(item) => item.stateId}
      onMove={handleMove}
      renderColumnHeader={(state, columnItems) => (
        <header className="flex items-center gap-2">
          <StateIcon category={state.category} color={state.color} />
          <h2 className="text-sm font-medium">{state.name}</h2>
          <span className="text-xs text-muted-foreground tabular-nums">
            {stateCounts?.[state.id] !== undefined &&
            stateCounts[state.id] !== columnItems.length
              ? `${columnItems.length} of ${stateCounts[state.id]}`
              : columnItems.length}
          </span>
          <button
            type="button"
            aria-label={`New issue in ${state.name}`}
            title={`New issue in ${state.name}`}
            // The state implies the team — the workspace dialog derives
            // both from this one id, so the payload stays minimal.
            onClick={() =>
              document.dispatchEvent(
                new CustomEvent(NEW_ISSUE_EVENT, {
                  detail: { stateId: state.id },
                }),
              )
            }
            className="ml-auto flex size-5 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <Plus aria-hidden className="size-3.5" />
          </button>
        </header>
      )}
      renderCard={(issue) => (
        <IssueBoardCard
          issue={issue}
          states={states}
          workspaceSlug={workspaceSlug}
          onMove={moveToPosition}
        />
      )}
      columnAriaLabel={(state) => `${state.name} column`}
      renderEmptyColumn={() => (
        <p className="px-2 pt-2 text-xs text-muted-foreground">No issues</p>
      )}
    />
  );
}
