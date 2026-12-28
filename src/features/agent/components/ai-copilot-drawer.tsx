"use client";

import { ArrowUp, History, Plus, Sparkles, X } from "lucide-react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import { Textarea } from "@/components/shadcn-ui/textarea";
import { toast } from "@/components/shadcn-ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/shadcn-ui/tooltip";
import { AiMessageList } from "@/features/agent/components/ai-message-list";
import { AiModeSelect } from "@/features/agent/components/ai-mode-select";
import { AiUpgradePanel } from "@/features/agent/components/ai-upgrade-panel";
import { VoiceMicButton } from "@/features/agent/components/voice-mic-button";
import {
  buildSimulatedReply,
  createSeedThreads,
  QUICK_PROMPTS,
} from "@/features/agent/mock-data";
import type {
  AiExecutionMode,
  AiMessage,
  AiThread,
  AiUiAction,
} from "@/features/agent/schemas";
import { NEW_ISSUE_EVENT } from "@/lib/workspace-events";

function extractWorkspaceSlug(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0];
  return first ?? "";
}

export function AiCopilotDrawer({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const workspaceSlug = extractWorkspaceSlug(pathname);

  const [threads, setThreads] = useState<AiThread[]>(() =>
    createSeedThreads(workspaceSlug),
  );
  const [activeThreadId, setActiveThreadId] = useState(
    () => threads[0]?.id ?? "",
  );
  const [input, setInput] = useState("");
  const [viaVoice, setViaVoice] = useState(false);
  const [isSending, setIsSending] = useState(false);
  // Prototype switch so reviewers can inspect both Pro and Free-exhausted UX.
  const [previewPlan, setPreviewPlan] = useState<"pro" | "free_exhausted">(
    "pro",
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const activeThread =
    threads.find((thread) => thread.id === activeThreadId) ?? threads[0];

  const messageCount = activeThread?.messages.length ?? 0;

  useEffect(() => {
    if (messageCount === 0) return;
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messageCount]);

  function runUiActions(actions?: AiUiAction[]) {
    if (!actions) return;
    for (const action of actions) {
      if (action.type === "navigate_to") {
        router.push(action.href as Route);
      } else if (action.type === "open_create_draft") {
        document.dispatchEvent(new CustomEvent(NEW_ISSUE_EVENT));
      } else if (action.type === "refresh") {
        router.refresh();
      }
    }
  }

  function updateActiveThread(updater: (thread: AiThread) => AiThread) {
    setThreads((current) =>
      current.map((thread) =>
        thread.id === activeThread?.id ? updater(thread) : thread,
      ),
    );
  }

  function handleNewThread() {
    const nextId = `thread-${Date.now()}`;
    const nextThread: AiThread = {
      id: nextId,
      title: "New conversation",
      mode: "ask",
      updatedAt: "Just now",
      messages: [],
    };
    setThreads((current) => [nextThread, ...current]);
    setActiveThreadId(nextId);
  }

  function handleModeChange(nextMode: AiExecutionMode) {
    updateActiveThread((thread) => ({ ...thread, mode: nextMode }));
  }

  function submitPrompt(rawText: string, fromVoice = false) {
    const text = rawText.trim();
    if (!text || !activeThread || isSending) return;
    const userMessage: AiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      viaVoice: fromVoice,
      createdAt: "Just now",
    };
    setInput("");
    setViaVoice(false);
    setIsSending(true);
    updateActiveThread((thread) => ({
      ...thread,
      title: thread.messages.length === 0 ? text.slice(0, 42) : thread.title,
      updatedAt: "Just now",
      messages: [...thread.messages, userMessage],
    }));

    setTimeout(() => {
      const reply = buildSimulatedReply({
        prompt: text,
        workspaceSlug,
        mode: activeThread.mode,
        viaVoice: fromVoice,
      });
      updateActiveThread((thread) => ({
        ...thread,
        updatedAt: "Just now",
        messages: [...thread.messages, reply],
      }));
      runUiActions(reply.uiActions);
      setIsSending(false);
    }, 350);
  }

  function updateProposalStatus(
    proposalId: string,
    status: "approved" | "rejected" | "undone",
  ) {
    updateActiveThread((thread) => ({
      ...thread,
      messages: thread.messages.map((message) => {
        if (message.proposal?.id !== proposalId) return message;
        return {
          ...message,
          steps: message.steps?.map((step) =>
            step.status === "waiting"
              ? {
                  ...step,
                  status: status === "rejected" ? "error" : "done",
                  label:
                    status === "approved"
                      ? "Approved & applied (simulated)"
                      : status === "undone"
                        ? "Reverted change (simulated)"
                        : "Rejected by user",
                }
              : step,
          ),
          proposal: { ...message.proposal, status },
        };
      }),
    }));
    if (status === "approved") {
      toast.add({
        title: "Action approved (preview)",
        description: "Live database mutation wires up in Phase 1.",
      });
    } else if (status === "undone") {
      toast.add({
        title: "Action undone (preview)",
        description: "State restored to previous value.",
      });
    }
  }

  function handleSelectDisambiguation(messageId: string, optionId: string) {
    updateActiveThread((thread) => {
      const target = thread.messages.find((m) => m.id === messageId);
      const option = target?.disambiguation?.options.find(
        (opt) => opt.id === optionId,
      );
      if (!option) return thread;
      const followUp: AiMessage = {
        id: `m-${Date.now()}`,
        role: "assistant",
        content: `Got it — please confirm before permanently deleting ${option.key}.`,
        steps: [
          {
            id: `s-${Date.now()}-1`,
            label: `Resolved target: ${option.key}`,
            status: "done",
          },
          {
            id: `s-${Date.now()}-2`,
            label: "Destructive gate — explicit confirmation required",
            status: "waiting",
          },
        ],
        proposal: {
          id: `prop-del-${Date.now()}`,
          toolName: "delete_issue",
          tier: "write_destructive",
          title: `Delete ${option.key}`,
          summary: `${option.title}. This cannot be undone.`,
          changes: [{ field: "Action", to: "Permanent delete" }],
          status: "pending",
          undoAvailable: false,
        },
        createdAt: "Just now",
      };
      return {
        ...thread,
        messages: [
          ...thread.messages.map((message) =>
            message.id === messageId && message.disambiguation
              ? {
                  ...message,
                  disambiguation: {
                    ...message.disambiguation,
                    selectedId: optionId,
                  },
                }
              : message,
          ),
          followUp,
        ],
      };
    });
  }

  return (
    <aside
      aria-label="Prism AI Copilot"
      className="flex size-full min-h-0 flex-col bg-background"
    >
      {/* Header */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-foreground">
            Prism AI
          </h2>
        </div>
        <div className="flex items-center gap-1">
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
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Recent threads</DropdownMenuLabel>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {threads.map((thread) => (
                  <DropdownMenuItem
                    key={thread.id}
                    onClick={() => setActiveThreadId(thread.id)}
                  >
                    <span className="min-w-0 flex-1 truncate">
                      {thread.title}
                    </span>
                    <span className="text-10 text-muted-foreground">
                      {thread.updatedAt}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="New conversation"
            onClick={handleNewThread}
          >
            <Plus className="size-3.5" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Close Prism AI"
            onClick={onClose}
          >
            <X className="size-3.5" aria-hidden />
          </Button>
        </div>
      </div>

      {/* Body */}
      {previewPlan === "free_exhausted" ? (
        <AiUpgradePanel
          canManageBilling
          onPreviewPro={() => setPreviewPlan("pro")}
        />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 scrollbar-thin overflow-y-auto px-3.5 py-4"
          >
            {activeThread && activeThread.messages.length > 0 ? (
              <AiMessageList
                messages={activeThread.messages}
                onApproveProposal={(id) => updateProposalStatus(id, "approved")}
                onRejectProposal={(id) => updateProposalStatus(id, "rejected")}
                onUndoProposal={(id) => updateProposalStatus(id, "undone")}
                onSelectDisambiguation={handleSelectDisambiguation}
              />
            ) : (
              <div className="space-y-3 py-4">
                <div className="space-y-1">
                  <p className="text-sm font-medium text-foreground">
                    How can I help?
                  </p>
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    Ask a question about your workspace, navigate live, or
                    propose changes with human-in-the-loop review.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_PROMPTS.map((prompt) => (
                    <Button
                      key={prompt}
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => submitPrompt(prompt)}
                      className="h-auto py-1 text-left text-11 font-normal whitespace-normal"
                    >
                      {prompt}
                    </Button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="shrink-0 px-3 pt-2 pb-3">
            <div className="rounded-xl border bg-card px-2.5 pt-2 pb-1.5 shadow-xs transition-colors focus-within:border-ring">
              <Textarea
                rows={2}
                value={input}
                placeholder={
                  isSending
                    ? "Thinking…"
                    : "Ask anything… (try 'open projects' or 'create a bug')"
                }
                onChange={(event) => {
                  setInput(event.target.value);
                  setViaVoice(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    submitPrompt(input, viaVoice);
                  }
                }}
                className="max-h-72 min-h-11 resize-none scrollbar-thin overflow-y-auto border-0 bg-transparent px-1 py-0.5 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent dark:focus-visible:ring-0"
              />
              <div className="mt-1 flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1">
                  {activeThread ? (
                    <AiModeSelect
                      value={activeThread.mode}
                      onChange={handleModeChange}
                      isFreePlan={false}
                    />
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Tooltip>
                    <TooltipTrigger
                      render={
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => setPreviewPlan("free_exhausted")}
                          className="h-6 px-1.5 text-10 text-muted-foreground tabular-nums hover:text-foreground"
                        />
                      }
                    >
                      Pro · 18/1000
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      18 of 1,000 monthly commands used (click to preview Free
                      limit)
                    </TooltipContent>
                  </Tooltip>
                  <VoiceMicButton
                    disabled={isSending}
                    onTranscript={(transcript) => {
                      setInput(transcript);
                      setViaVoice(true);
                    }}
                  />
                  <Button
                    type="button"
                    size="icon-xs"
                    aria-label="Send message"
                    disabled={isSending || input.trim().length === 0}
                    onClick={() => submitPrompt(input, viaVoice)}
                    className="rounded-full"
                  >
                    <ArrowUp className="size-3.5" aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}
