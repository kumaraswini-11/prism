"use client";

import { Brain, Loader2, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import { Input } from "@/components/shadcn-ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn-ui/popover";
import { Separator } from "@/components/shadcn-ui/separator";
import { toast } from "@/components/shadcn-ui/toast";

type MemoryEntry = {
  id: string;
  scope: "user" | "workspace";
  key: string;
  content: string;
  updatedAt: string;
};

type MemoryPayload = {
  memories: MemoryEntry[];
  indexedCount: number;
  allowRag: boolean;
  allowWorkspaceMemory: boolean;
  canManageWorkspace: boolean;
};

// Honest Memory & RAG control surface: lets users inspect/delete every saved
// AI preference and lets Pro admins trigger incremental pgvector syncing.
export function AiMemoryPopover({ workspaceSlug }: { workspaceSlug: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [data, setData] = useState<MemoryPayload | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [contentInput, setContentInput] = useState("");

  const loadMemories = useCallback(async () => {
    if (!workspaceSlug) return;
    setLoading(true);
    try {
      const res = await fetch(
        `/api/agent/memories?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
      );
      if (res.ok) {
        setData((await res.json()) as MemoryPayload);
      }
    } finally {
      setLoading(false);
    }
  }, [workspaceSlug]);

  useEffect(() => {
    if (open) {
      void loadMemories();
    }
  }, [open, loadMemories]);

  async function handleAddMemory(event: React.FormEvent) {
    event.preventDefault();
    const key = keyInput.trim();
    const content = contentInput.trim();
    if (key.length < 2 || content.length < 2) return;
    const res = await fetch("/api/agent/memories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workspaceSlug, scope: "user", key, content }),
    });
    if (!res.ok) {
      toast.add({ title: "Could not save memory", type: "error" });
      return;
    }
    setKeyInput("");
    setContentInput("");
    await loadMemories();
  }

  async function handleDelete(memoryId: string) {
    const res = await fetch(
      `/api/agent/memories/${encodeURIComponent(memoryId)}?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      toast.add({ title: "Could not delete memory", type: "error" });
      return;
    }
    setData((prev) =>
      prev
        ? { ...prev, memories: prev.memories.filter((m) => m.id !== memoryId) }
        : prev,
    );
  }

  async function handleSyncRag() {
    setSyncing(true);
    try {
      const res = await fetch("/api/agent/rag/reindex", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceSlug }),
      });
      const json = (await res.json().catch(() => null)) as {
        ok?: boolean;
        indexed?: number;
        message?: string;
      } | null;
      if (!res.ok || !json?.ok) {
        toast.add({
          title: "RAG sync failed",
          description: json?.message ?? "Please try again.",
          type: "error",
        });
        return;
      }
      toast.add({
        title: "RAG index synced",
        description: `Embedded ${json.indexed ?? 0} changed record(s).`,
      });
      await loadMemories();
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="AI memory and RAG index"
          />
        }
      >
        <Brain className="size-3.5" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 space-y-3 p-3">
        <div className="space-y-0.5">
          <h3 className="text-xs font-semibold text-foreground">
            Saved AI Memory
          </h3>
          <p className="text-11 text-muted-foreground">
            Preferences Prism AI remembers across chats.
          </p>
        </div>

        <form onSubmit={(e) => void handleAddMemory(e)} className="space-y-1.5">
          <Input
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="Topic (e.g. default_team)"
            className="h-7 text-xs"
          />
          <div className="flex gap-1.5">
            <Input
              value={contentInput}
              onChange={(e) => setContentInput(e.target.value)}
              placeholder="Preference to remember…"
              className="h-7 text-xs"
            />
            <Button
              type="submit"
              size="icon-xs"
              aria-label="Save memory"
              disabled={
                keyInput.trim().length < 2 || contentInput.trim().length < 2
              }
              className="size-7 shrink-0"
            >
              <Plus className="size-3.5" aria-hidden />
            </Button>
          </div>
        </form>

        <div className="max-h-40 scrollbar-thin space-y-1.5 overflow-y-auto">
          {loading ? (
            <div className="flex justify-center py-4">
              <Loader2
                className="size-3.5 animate-spin text-muted-foreground"
                aria-label="Loading memories"
              />
            </div>
          ) : data && data.memories.length > 0 ? (
            data.memories.map((memory) => (
              <div
                key={memory.id}
                className="flex items-start justify-between gap-2 rounded-md border bg-muted/30 px-2 py-1.5 text-11"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate font-medium text-foreground">
                      {memory.key}
                    </span>
                    <Badge variant="outline" className="h-4 px-1 py-0 text-10">
                      {memory.scope}
                    </Badge>
                  </div>
                  <p className="text-muted-foreground">{memory.content}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Delete ${memory.key}`}
                  onClick={() => void handleDelete(memory.id)}
                  className="size-5 shrink-0 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3" aria-hidden />
                </Button>
              </div>
            ))
          ) : (
            <p className="py-2 text-center text-11 text-muted-foreground">
              No saved memories yet.
            </p>
          )}
        </div>

        <Separator />

        <div className="flex items-center justify-between gap-2 text-11">
          <span className="text-muted-foreground tabular-nums">
            RAG index: {data?.indexedCount ?? 0} doc(s)
          </span>
          {data?.allowRag && data?.canManageWorkspace ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={syncing}
              onClick={() => void handleSyncRag()}
              className="h-6 gap-1 px-2 text-10"
            >
              <RefreshCw
                className={syncing ? "size-3 animate-spin" : "size-3"}
                aria-hidden
              />
              {syncing ? "Syncing…" : "Sync index"}
            </Button>
          ) : (
            <span className="text-10 text-muted-foreground">
              {data?.allowRag ? "Admin sync" : "Pro feature"}
            </span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
