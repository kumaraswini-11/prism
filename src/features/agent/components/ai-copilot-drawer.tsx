"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { AlertCircle, Loader2, Plus, Sparkles, X } from "lucide-react";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import { Card, CardContent } from "@/components/shadcn-ui/card";
import { toast } from "@/components/shadcn-ui/toast";
import { AiComposer } from "@/features/agent/components/ai-composer";
import { AiMemoryPopover } from "@/features/agent/components/ai-memory-popover";
import { AiMessageList } from "@/features/agent/components/ai-message-list";
import { AiRetryNotice } from "@/features/agent/components/ai-retry-notice";
import { AiThreadMenu } from "@/features/agent/components/ai-thread-menu";
import { AiUpgradePanel } from "@/features/agent/components/ai-upgrade-panel";
import {
  type AiExecutionMode,
  type AiProposal,
  type AiThreadSummary,
  type AiUiAction,
  isUndoableAiTool,
} from "@/features/agent/schemas";
import {
  extractAiContext,
  extractToolUiActions,
  mapUiMessageToView,
  QUICK_PROMPTS,
} from "@/features/agent/ui-message-mapper";
import { NEW_ISSUE_EVENT } from "@/lib/workspace-events";

type AgentStatus = {
  configured: boolean;
  modelFast: string;
  aiEnabled: boolean;
  maxMode: AiExecutionMode;
  allowVoice: boolean;
  canManageBilling: boolean;
  entitlements: {
    planKey: "free" | "pro";
    status: string;
    limits: {
      monthlyAiCommands: number;
      allowAutoSafeMode: boolean;
      allowVoice: boolean;
      allowRag: boolean;
      maxThreads: number | null;
    };
    usage: {
      periodKey: string;
      usedCount: number;
      monthlyLimit: number;
      remaining: number;
      resetsAt: string;
    };
  };
};

type ProposalOverride = {
  status: AiProposal["status"];
  undoAvailable?: boolean;
};

export function AiCopilotDrawer({ onClose }: { onClose: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const context = useMemo(() => extractAiContext(pathname), [pathname]);
  const workspaceSlug = context.workspaceSlug;

  const [agentStatus, setAgentStatus] = useState<AgentStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [threads, setThreads] = useState<AiThreadSummary[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [mode, setMode] = useState<AiExecutionMode>("ask");
  const [input, setInput] = useState("");
  const [viaVoice, setViaVoice] = useState(false);
  const [proposalOverrides, setProposalOverrides] = useState<
    Record<string, ProposalOverride>
  >({});
  const [messageTimestamps, setMessageTimestamps] = useState<
    Record<string, string>
  >({});
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const executedToolCallsRef = useRef<Set<string>>(new Set());
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const threadIdRef = useRef<string | null>(activeThreadId);
  threadIdRef.current = activeThreadId;
  const contextRef = useRef(context);
  contextRef.current = context;
  const viaVoiceRef = useRef(viaVoice);
  viaVoiceRef.current = viaVoice;

  const loadStatusAndThreads = useCallback(async () => {
    if (!workspaceSlug) return;
    setStatusLoading(true);
    try {
      const [statusRes, threadsRes] = await Promise.all([
        fetch(
          `/api/agent/status?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
        ),
        fetch(
          `/api/agent/threads?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
        ),
      ]);
      if (statusRes.ok) {
        const data = (await statusRes.json()) as AgentStatus;
        setAgentStatus(data);
        if (!data.entitlements.limits.allowAutoSafeMode) {
          setMode("ask");
        }
      }
      if (threadsRes.ok) {
        const data = (await threadsRes.json()) as {
          threads: AiThreadSummary[];
        };
        setThreads(data.threads);
      }
    } finally {
      setStatusLoading(false);
    }
  }, [workspaceSlug]);

  useEffect(() => {
    void loadStatusAndThreads();
  }, [loadStatusAndThreads]);

  const transport = useMemo(
    () =>
      new DefaultChatTransport({
        api: "/api/agent/chat",
        fetch: async (url, init) => {
          const response = await fetch(url, init);
          const createdThreadId = response.headers.get("X-Prism-Thread-Id");
          const usedHeader = response.headers.get("X-Prism-Quota-Used");
          const limitHeader = response.headers.get("X-Prism-Quota-Limit");
          if (createdThreadId && !threadIdRef.current) {
            threadIdRef.current = createdThreadId;
            setActiveThreadId(createdThreadId);
          }
          if (usedHeader && limitHeader) {
            const used = Number.parseInt(usedHeader, 10);
            const limit = Number.parseInt(limitHeader, 10);
            if (Number.isFinite(used) && Number.isFinite(limit)) {
              setAgentStatus((prev) =>
                prev
                  ? {
                      ...prev,
                      entitlements: {
                        ...prev.entitlements,
                        usage: {
                          ...prev.entitlements.usage,
                          usedCount: used,
                          monthlyLimit: limit,
                          remaining: Math.max(0, limit - used),
                        },
                      },
                    }
                  : prev,
              );
            }
          }
          return response;
        },
        prepareSendMessagesRequest: ({ messages }) => ({
          body: {
            threadId: threadIdRef.current ?? undefined,
            mode: modeRef.current,
            viaVoice: viaVoiceRef.current || undefined,
            context: contextRef.current,
            messages,
          },
        }),
      }),
    [],
  );

  const {
    messages: uiMessages,
    setMessages,
    sendMessage,
    regenerate,
    stop,
    status: chatStatus,
    error: chatError,
    clearError,
  } = useChat({
    transport,
    onFinish: () => {
      void loadStatusAndThreads();
    },
    onError: () => {
      void loadStatusAndThreads();
    },
  });

  const isStreaming = chatStatus === "submitted" || chatStatus === "streaming";

  useEffect(() => {
    if (!isStreaming) {
      setElapsedSeconds(0);
      return;
    }
    const started = Date.now();
    const timer = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - started) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isStreaming]);

  const runUiActions = useCallback(
    (actions: AiUiAction[]) => {
      for (const action of actions) {
        if (action.type === "navigate_to") {
          router.push(action.href as Route);
        } else if (action.type === "open_create_draft") {
          document.dispatchEvent(
            new CustomEvent(NEW_ISSUE_EVENT, {
              detail: action.teamId ? { teamId: action.teamId } : undefined,
            }),
          );
        } else if (action.type === "refresh") {
          router.refresh();
        }
      }
    },
    [router],
  );

  useEffect(() => {
    for (const msg of uiMessages) {
      if (msg.role !== "assistant") continue;
      for (const entry of extractToolUiActions(msg)) {
        if (executedToolCallsRef.current.has(entry.toolCallId)) continue;
        executedToolCallsRef.current.add(entry.toolCallId);
        runUiActions(entry.actions);
      }
    }
  }, [uiMessages, runUiActions]);

  useEffect(() => {
    setMessageTimestamps((prev) => {
      let changed = false;
      const next = { ...prev };
      const now = new Date().toISOString();
      for (const msg of uiMessages) {
        if (!next[msg.id]) {
          next[msg.id] = now;
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [uiMessages]);

  const viewMessages = useMemo(
    () =>
      uiMessages.map((message) =>
        mapUiMessageToView(
          message,
          proposalOverrides,
          messageTimestamps[message.id],
        ),
      ),
    [uiMessages, proposalOverrides, messageTimestamps],
  );

  const lastMessage = viewMessages[viewMessages.length - 1];
  const lastMessageLength = lastMessage?.content.length ?? 0;
  const showPendingThinking =
    isStreaming &&
    (!lastMessage ||
      lastMessage.role === "user" ||
      (!lastMessage.content && !lastMessage.proposal));
  const pendingLabel =
    lastMessage?.role === "assistant" &&
    lastMessage.steps &&
    lastMessage.steps.length > 0 &&
    !lastMessage.steps.some((step) => step.status === "running")
      ? "Writing response…"
      : "Thinking…";
  const lastAssistantEmpty =
    !isStreaming &&
    !chatError &&
    lastMessage?.role === "assistant" &&
    !lastMessage.content &&
    !lastMessage.proposal &&
    !lastMessage.disambiguation;

  useEffect(() => {
    if (viewMessages.length === 0 && lastMessageLength === 0 && !isStreaming) {
      return;
    }
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [viewMessages.length, lastMessageLength, isStreaming]);

  function handleNewThread() {
    setActiveThreadId(null);
    threadIdRef.current = null;
    setMessages([]);
    setProposalOverrides({});
    setMessageTimestamps({});
    executedToolCallsRef.current.clear();
    clearError();
  }

  async function handleDeleteThread(threadId: string): Promise<boolean> {
    const res = await fetch(
      `/api/agent/threads/${encodeURIComponent(threadId)}?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
      { method: "DELETE" },
    );
    if (!res.ok) {
      toast.add({ title: "Could not delete conversation", type: "error" });
      return false;
    }
    setThreads((prev) => prev.filter((thread) => thread.id !== threadId));
    if (activeThreadId === threadId) {
      handleNewThread();
    }
    return true;
  }

  async function handleSelectThread(thread: AiThreadSummary) {
    try {
      const res = await fetch(
        `/api/agent/threads/${encodeURIComponent(thread.id)}?workspaceSlug=${encodeURIComponent(workspaceSlug)}`,
      );
      if (!res.ok) {
        toast.add({ title: "Could not load conversation", type: "error" });
        return;
      }
      const data = (await res.json()) as {
        thread: AiThreadSummary;
        messages: {
          id: string;
          role: "user" | "assistant";
          parts: unknown;
          createdAt: string;
        }[];
        proposals: {
          id: string;
          status: string;
          toolName: string;
          previousState: unknown;
        }[];
      };
      const overrides: Record<string, ProposalOverride> = {};
      for (const p of data.proposals) {
        overrides[p.id] = {
          status:
            p.status === "executed"
              ? "approved"
              : (p.status as AiProposal["status"]),
          undoAvailable:
            p.status === "executed" &&
            isUndoableAiTool(p.toolName) &&
            Boolean(p.previousState),
        };
      }
      const timestamps: Record<string, string> = {};
      for (const m of data.messages) {
        if (m.createdAt) timestamps[m.id] = m.createdAt;
      }
      setActiveThreadId(thread.id);
      threadIdRef.current = thread.id;
      setMode(data.thread.mode);
      setProposalOverrides(overrides);
      setMessageTimestamps(timestamps);
      const restored: UIMessage[] = data.messages.map((m) => ({
        id: m.id,
        role: m.role,
        parts: Array.isArray(m.parts) ? (m.parts as UIMessage["parts"]) : [],
      }));
      executedToolCallsRef.current.clear();
      for (const msg of restored) {
        for (const entry of extractToolUiActions(msg)) {
          executedToolCallsRef.current.add(entry.toolCallId);
        }
      }
      setMessages(restored);
      clearError();
    } catch {
      toast.add({ title: "Could not load conversation", type: "error" });
    }
  }

  async function handleModeChange(nextMode: AiExecutionMode) {
    setMode(nextMode);
    modeRef.current = nextMode;
    if (!activeThreadId) return;
    const res = await fetch(
      `/api/agent/threads/${encodeURIComponent(activeThreadId)}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceSlug, mode: nextMode }),
      },
    );
    if (!res.ok) {
      setMode("ask");
      modeRef.current = "ask";
      toast.add({
        title: "Mode unavailable",
        description: "Auto (safe) mode requires the Pro plan.",
        type: "error",
      });
    }
  }

  function submitPrompt(rawText: string, fromVoice = false) {
    const text = rawText.trim();
    if (!text || isStreaming) return;
    viaVoiceRef.current = fromVoice;
    setInput("");
    setViaVoice(false);
    clearError();
    void sendMessage({ text });
  }

  async function handleProposalDecision(
    proposalId: string,
    decision: "approve" | "reject" | "undo",
  ) {
    const res = await fetch(
      `/api/agent/proposals/${encodeURIComponent(proposalId)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workspaceSlug, decision }),
      },
    );
    const data = (await res.json().catch(() => null)) as {
      ok?: boolean;
      status?: AiProposal["status"];
      undoAvailable?: boolean;
      message?: string;
      uiActions?: AiUiAction[];
    } | null;

    if (!res.ok || !data?.ok) {
      toast.add({
        title: "Action failed",
        description: data?.message ?? "Could not update proposal.",
        type: "error",
      });
      return;
    }

    setProposalOverrides((prev) => ({
      ...prev,
      [proposalId]: {
        status:
          data.status ?? (decision === "reject" ? "rejected" : "approved"),
        undoAvailable: data.undoAvailable,
      },
    }));
    if (data.uiActions?.length) {
      runUiActions(data.uiActions);
    }
    toast.add({
      title:
        decision === "approve"
          ? "Action applied"
          : decision === "undo"
            ? "Action reverted"
            : "Proposal rejected",
      description: data.message,
    });
  }

  function handleRetry() {
    clearError();
    void regenerate();
  }

  const isFreePlan = agentStatus?.entitlements.planKey === "free";
  const quotaExhausted =
    agentStatus !== null && agentStatus.entitlements.usage.remaining <= 0;
  const planLabel = agentStatus
    ? `${agentStatus.entitlements.planKey === "pro" ? "Pro" : "Free"} · ${agentStatus.entitlements.usage.usedCount}/${agentStatus.entitlements.usage.monthlyLimit}`
    : "…";
  const quotaTooltip = agentStatus
    ? `${agentStatus.entitlements.usage.remaining} commands remaining this month`
    : "Loading plan usage";

  return (
    <aside
      aria-label="Prism AI Copilot"
      className="flex size-full min-h-0 flex-col bg-background"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="size-4 shrink-0 text-primary" aria-hidden />
          <h2 className="truncate text-sm font-semibold text-foreground">
            Prism AI
          </h2>
        </div>
        <div className="flex items-center gap-1">
          <AiMemoryPopover workspaceSlug={workspaceSlug} />
          <AiThreadMenu
            threads={threads}
            onSelectThread={(thread) => void handleSelectThread(thread)}
            onDeleteThread={handleDeleteThread}
          />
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

      {statusLoading ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2
            className="size-4 animate-spin text-muted-foreground"
            aria-label="Loading Prism AI"
          />
        </div>
      ) : agentStatus && !agentStatus.configured ? (
        <div className="flex flex-1 flex-col justify-center p-4">
          <Card size="sm">
            <CardContent className="space-y-2">
              <div className="flex items-center gap-2 text-xs font-medium text-foreground">
                <AlertCircle
                  className="size-4 shrink-0 text-muted-foreground"
                  aria-hidden
                />
                <span>Gemini API key required</span>
              </div>
              <p className="text-xs leading-relaxed text-muted-foreground">
                Add{" "}
                <code className="rounded bg-muted px-1 py-0.5 font-mono text-11">
                  GOOGLE_GENERATIVE_AI_API_KEY
                </code>{" "}
                to your server environment and restart to enable live AI
                responses.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : agentStatus && !agentStatus.aiEnabled ? (
        <div className="flex flex-1 flex-col justify-center p-4">
          <Card size="sm">
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Prism AI is currently disabled by a workspace administrator.
              </p>
            </CardContent>
          </Card>
        </div>
      ) : quotaExhausted ? (
        <AiUpgradePanel canManageBilling={agentStatus?.canManageBilling} />
      ) : (
        <>
          <div
            ref={scrollRef}
            className="min-h-0 flex-1 scrollbar-thin overflow-y-auto px-3.5 py-4"
          >
            {viewMessages.length > 0 ? (
              <AiMessageList
                messages={viewMessages}
                onApproveProposal={(id) =>
                  void handleProposalDecision(id, "approve")
                }
                onRejectProposal={(id) =>
                  void handleProposalDecision(id, "reject")
                }
                onUndoProposal={(id) => void handleProposalDecision(id, "undo")}
                onSelectDisambiguation={() => {}}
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
            {showPendingThinking ? (
              <div
                aria-live="polite"
                className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"
              >
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                <span>
                  {elapsedSeconds > 0
                    ? `${pendingLabel} ${elapsedSeconds}s`
                    : pendingLabel}
                </span>
              </div>
            ) : null}
            {lastAssistantEmpty ? (
              <AiRetryNotice
                tone="muted"
                message="The model finished those steps without returning a final answer. Please try again."
                onRetry={handleRetry}
              />
            ) : null}
            {chatError ? (
              <AiRetryNotice
                tone="error"
                message={
                  chatError.message ||
                  "Failed to generate a response. Your quota was not charged."
                }
                onRetry={handleRetry}
              />
            ) : null}
          </div>

          <AiComposer
            input={input}
            onInputChange={(value) => {
              setInput(value);
              setViaVoice(false);
            }}
            onVoiceTranscript={(transcript) => {
              setInput(transcript);
              setViaVoice(true);
            }}
            onSubmit={() => submitPrompt(input, viaVoice)}
            onStop={() => void stop()}
            isStreaming={isStreaming}
            mode={mode}
            onModeChange={(next) => void handleModeChange(next)}
            isFreePlan={Boolean(isFreePlan)}
            allowVoice={agentStatus?.allowVoice !== false}
            planLabel={planLabel}
            quotaTooltip={quotaTooltip}
          />
        </>
      )}
    </aside>
  );
}
