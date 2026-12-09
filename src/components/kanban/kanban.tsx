"use client";

import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from "@atlaskit/pragmatic-drag-and-drop/adapter/element-adapter";
import { combine } from "@atlaskit/pragmatic-drag-and-drop/utils/combine";
import { setCustomNativeDragPreview } from "@atlaskit/pragmatic-drag-and-drop/utils/set-custom-native-drag-preview";
import {
  autoScrollForElements,
  autoScrollWindowForElements,
} from "@atlaskit/pragmatic-drag-and-drop-auto-scroll/element";
import { attachClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/attach-closest-edge";
import { extractClosestEdge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge/extract-closest-edge";
import type { Edge } from "@atlaskit/pragmatic-drag-and-drop-hitbox/types";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

// ── Contract ────────────────────────────────────────────────────────────────
// The kanban primitive is domain-blind drag mechanics: it knows items have
// ids and belong to columns — nothing more. Ordering semantics (fractional
// keys, indices, whatever the domain uses) belong to the consumer:
//
//   - `items` MUST arrive in display order. The primitive groups by column
//     preserving the given order; it never sorts.
//   - `onMove` reports POSITIONAL events — neighbor item ids, not keys or
//     indices. The consumer decides what a move means and whether it is a
//     no-op. The primitive does not reorder anything itself: it is a
//     controlled surface, and the consumer owns the data.
//
// Composition contract (the kibo/reui mental model, adapted): the exported
// pieces — KanbanRoot, KanbanColumnShell, KanbanCardShell — are the
// structural composition layer; the high-level <Kanban> is itself only a
// composition of those pieces. Consumers with structural needs the
// high-level API cannot express (column footers, collapsible columns,
// column menus) compose the shells directly rather than editing the
// primitive.
//
// Accessibility contract: drag is a pointer enhancement, never the only
// path. Consumers must expose move operations through visible controls
// (menus) — Atlassian's a11y guidance treats visible controls as the
// required alternative outcome path, not a nicety.

export type KanbanMoveEvent = {
  /** The dragged item */
  itemId: string;
  /** The column it was dropped into */
  columnId: string;
  /** The item immediately preceding the insertion point in the target
   *  column (dragged item excluded) — null means top of column */
  beforeItemId: string | null;
  /** The item immediately following the insertion point — null means end */
  afterItemId: string | null;
};

type ItemDragData = {
  type: "kanban-item";
  itemId: string;
  columnId: string;
};

function isItemData(
  data: Record<string | symbol, unknown>,
): data is Record<string | symbol, unknown> & ItemDragData {
  return data.type === "kanban-item";
}

function isColumnData(data: Record<string | symbol, unknown>): data is Record<
  string | symbol,
  unknown
> & {
  type: "kanban-column";
  columnId: string;
} {
  return data.type === "kanban-column";
}

// ── Card shell ──────────────────────────────────────────────────────────────
// The draggable surface AND the positional drop target. Card content is the
// consumer's — the shell owns drag chrome only: edge indicators, source
// fading, and the floating drag preview (a portal clone rendered into the
// native drag image, the pragmatic-idiomatic overlay).
export function KanbanCardShell({
  itemId,
  columnId,
  className,
  children,
}: {
  itemId: string;
  columnId: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [edge, setEdge] = useState<Edge | null>(null);
  const [preview, setPreview] = useState<{
    container: HTMLElement;
    width: number;
  } | null>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    const data: ItemDragData = { type: "kanban-item", itemId, columnId };
    return combine(
      draggable({
        element,
        getInitialData: () => data,
        onGenerateDragPreview: ({ nativeSetDragImage }) => {
          setCustomNativeDragPreview({
            nativeSetDragImage,
            render: ({ container }) => {
              setPreview({
                container,
                width: element.getBoundingClientRect().width,
              });
            },
          });
        },
        onDragStart: () => setDragging(true),
        onDrop: () => {
          setDragging(false);
          setPreview(null);
        },
      }),
      dropTargetForElements({
        element,
        canDrop: ({ source }) =>
          isItemData(source.data) && source.data.itemId !== itemId,
        getData: ({ input, element: targetElement }) =>
          attachClosestEdge(data, {
            input,
            element: targetElement,
            allowedEdges: ["top", "bottom"],
          }),
        onDrag: ({ self }) => {
          const next = extractClosestEdge(self.data);
          setEdge((current) => (current === next ? current : next));
        },
        onDragLeave: () => setEdge(null),
        onDrop: () => setEdge(null),
      }),
    );
  }, [itemId, columnId]);

  return (
    <div
      ref={ref}
      data-slot="kanban-card"
      className={cn(
        "relative transition-opacity",
        dragging && "opacity-40",
        className,
      )}
    >
      {edge === "top" ? (
        <div className="pointer-events-none absolute inset-x-0 -top-1 z-10 h-0.5 rounded-full bg-primary" />
      ) : null}
      {edge === "bottom" ? (
        <div className="pointer-events-none absolute inset-x-0 -bottom-1 z-10 h-0.5 rounded-full bg-primary" />
      ) : null}
      {children}
      {preview
        ? createPortal(
            <div
              style={{ width: preview.width }}
              className="rounded-md shadow-lg"
            >
              {children}
            </div>,
            preview.container,
          )
        : null}
    </div>
  );
}

// ── Column shell ────────────────────────────────────────────────────────────
// The coarse drop target: empty columns and drops in the gaps resolve to
// "end of column". Item targets are innermost and win when both are present
// (pragmatic orders dropTargets innermost-first; KanbanRoot's monitor
// resolves that chain). Also the vertical auto-scroll zone during drags.
export function KanbanColumnShell({
  columnId,
  className,
  children,
}: {
  columnId: string;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    return combine(
      dropTargetForElements({
        element,
        canDrop: ({ source }) => isItemData(source.data),
        getData: () => ({ type: "kanban-column", columnId }),
        onDrag: () => setDragOver(true),
        onDragLeave: () => setDragOver(false),
        onDrop: () => setDragOver(false),
      }),
      autoScrollForElements({ element }),
    );
  }, [columnId]);

  return (
    <div
      ref={ref}
      data-slot="kanban-column-content"
      className={cn(
        "flex min-h-0 flex-1 scrollbar-thin flex-col gap-1.5 overflow-y-auto rounded-b-xl p-1.5 transition-colors",
        dragOver && "bg-accent/40",
        className,
      )}
    >
      {children}
    </div>
  );
}

// ── Root ────────────────────────────────────────────────────────────────────
// One monitor per board, resolving the drop-target chain into positional
// events. Items arrive in display order; resolution computes neighbor ids in
// the target column with the dragged item excluded. Window-level auto-scroll
// lives here — vertical page scroll is a board-wide concern.
export function KanbanRoot<TItem extends { id: string }>({
  items,
  columnOf,
  onMove,
  children,
}: {
  items: TItem[];
  columnOf: (item: TItem) => string;
  onMove: (event: KanbanMoveEvent) => void;
  children: ReactNode;
}) {
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const columnOfRef = useRef(columnOf);
  columnOfRef.current = columnOf;
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  useEffect(() => {
    return combine(
      autoScrollWindowForElements(),
      monitorForElements({
        canMonitor: ({ source }) => isItemData(source.data),
        onDrop: ({ source, location }) => {
          if (!isItemData(source.data)) {
            return;
          }
          const targets = location.current.dropTargets;
          const itemTarget = targets.find((target) => isItemData(target.data));
          const columnTarget = targets.find((target) =>
            isColumnData(target.data),
          );
          if (!itemTarget && !columnTarget) {
            return;
          }

          const draggedId = source.data.itemId as string;
          const currentItems = itemsRef.current;
          const inColumn = (columnId: string) =>
            currentItems.filter(
              (item) =>
                columnOfRef.current(item) === columnId && item.id !== draggedId,
            );

          let columnId: string;
          let beforeItemId: string | null;
          let afterItemId: string | null;

          if (itemTarget && isItemData(itemTarget.data)) {
            columnId = itemTarget.data.columnId as string;
            const targetId = itemTarget.data.itemId as string;
            const edge = extractClosestEdge(itemTarget.data) ?? "bottom";
            const ordered = inColumn(columnId);
            const targetIndex = ordered.findIndex(
              (item) => item.id === targetId,
            );
            if (targetIndex === -1) {
              return;
            }
            if (edge === "top") {
              beforeItemId = ordered[targetIndex - 1]?.id ?? null;
              afterItemId = ordered[targetIndex]?.id ?? null;
            } else {
              beforeItemId = ordered[targetIndex]?.id ?? null;
              afterItemId = ordered[targetIndex + 1]?.id ?? null;
            }
          } else if (columnTarget && isColumnData(columnTarget.data)) {
            columnId = columnTarget.data.columnId;
            const ordered = inColumn(columnId);
            beforeItemId = ordered[ordered.length - 1]?.id ?? null;
            afterItemId = null;
          } else {
            return;
          }

          onMoveRef.current({
            itemId: draggedId,
            columnId,
            beforeItemId,
            afterItemId,
          });
        },
      }),
    );
  }, []);

  return <>{children}</>;
}

// ── High-level board ────────────────────────────────────────────────────────
// The common case as a composition of the exported pieces: horizontal scroll
// of columns, cards inside column shells. Structural variation beyond what
// the render props express belongs in a direct composition of KanbanRoot +
// shells — not in added props here.
export function Kanban<
  TItem extends { id: string },
  TColumn extends { id: string },
>({
  columns,
  items,
  columnOf,
  onMove,
  renderColumnHeader,
  renderCard,
  renderEmptyColumn,
  columnAriaLabel,
  className,
  columnClassName,
}: {
  columns: TColumn[];
  items: TItem[];
  columnOf: (item: TItem) => string;
  onMove: (event: KanbanMoveEvent) => void;
  renderColumnHeader: (column: TColumn, items: TItem[]) => ReactNode;
  renderCard: (item: TItem) => ReactNode;
  renderEmptyColumn?: (column: TColumn) => ReactNode;
  columnAriaLabel?: (column: TColumn) => string;
  className?: string;
  columnClassName?: string;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) {
      return;
    }
    return autoScrollForElements({
      element,
      getAllowedAxis: () => "horizontal",
    });
  }, []);

  const itemsIn = (columnId: string) =>
    items.filter((item) => columnOf(item) === columnId);

  return (
    <KanbanRoot items={items} columnOf={columnOf} onMove={onMove}>
      <div
        ref={scrollRef}
        data-slot="kanban"
        className={cn(
          "flex scrollbar-thin gap-3 overflow-x-auto pb-4",
          className,
        )}
      >
        {columns.map((column) => {
          const columnItems = itemsIn(column.id);
          return (
            <section
              key={column.id}
              data-slot="kanban-column"
              className={cn(
                "flex max-h-full min-h-24 w-64 shrink-0 flex-col rounded-xl border bg-muted/40",
                columnClassName,
              )}
              aria-label={columnAriaLabel ? columnAriaLabel(column) : undefined}
            >
              <div
                data-slot="kanban-column-header"
                className="border-b px-3 py-2.5"
              >
                {renderColumnHeader(column, columnItems)}
              </div>
              <KanbanColumnShell columnId={column.id}>
                {columnItems.map((item) => (
                  <KanbanCardShell
                    key={item.id}
                    itemId={item.id}
                    columnId={column.id}
                  >
                    {renderCard(item)}
                  </KanbanCardShell>
                ))}
                {columnItems.length === 0 && renderEmptyColumn
                  ? renderEmptyColumn(column)
                  : null}
              </KanbanColumnShell>
            </section>
          );
        })}
      </div>
    </KanbanRoot>
  );
}
