"use client";

import { History, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import type { AiThreadSummary } from "@/features/agent/schemas";

// Conversation history menu with accessible non-nested delete buttons
// (sibling Button beside DropdownMenuItem rather than inside role="menuitem")
// and a destructive confirmation dialog.
export function AiThreadMenu({
  threads,
  onSelectThread,
  onDeleteThread,
}: {
  threads: AiThreadSummary[];
  onSelectThread: (thread: AiThreadSummary) => void;
  onDeleteThread: (threadId: string) => Promise<boolean>;
}) {
  const [pendingDelete, setPendingDelete] = useState<AiThreadSummary | null>(
    null,
  );
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleConfirmDelete() {
    if (!pendingDelete) return;
    setIsDeleting(true);
    try {
      const deleted = await onDeleteThread(pendingDelete.id);
      if (deleted) {
        setPendingDelete(null);
      }
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Conversation history"
            />
          }
        >
          <History className="size-3.5" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Recent threads</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            {threads.length === 0 ? (
              <DropdownMenuItem disabled>
                No saved conversations yet
              </DropdownMenuItem>
            ) : (
              threads.map((thread) => (
                <div key={thread.id} className="flex items-center gap-1 pr-1">
                  <DropdownMenuItem
                    onClick={() => onSelectThread(thread)}
                    className="min-w-0 flex-1"
                  >
                    <span className="truncate">{thread.title}</span>
                  </DropdownMenuItem>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Delete conversation ${thread.title}`}
                    onClick={() => setPendingDelete(thread)}
                    className="size-6 shrink-0 text-destructive/80 hover:bg-destructive/10 hover:text-destructive"
                  >
                    <Trash2 className="size-3" aria-hidden />
                  </Button>
                </div>
              ))
            )}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) {
            setPendingDelete(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>
              This permanently removes{" "}
              <span className="font-medium text-foreground">
                {pendingDelete?.title}
              </span>{" "}
              and its messages. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isDeleting}
              onClick={() => setPendingDelete(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={isDeleting}
              onClick={() => void handleConfirmDelete()}
            >
              {isDeleting ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
