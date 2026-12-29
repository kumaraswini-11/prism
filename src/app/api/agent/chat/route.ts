import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  safeValidateUIMessages,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";

import { listAiMemories } from "@/data/ai-memory";
import { appendAiMessage, createAiThread, getAiThread } from "@/data/ai-thread";
import { getWorkspaceAiSettings, recordAiUsage } from "@/data/ai-usage";
import {
  checkAiBurstRateLimit,
  getWorkspaceEntitlements,
  releaseAiCommandQuota,
  reserveAiCommandQuota,
} from "@/data/billing";
import { env } from "@/env";
import { authorizeAgentRequest } from "@/features/agent/api-guard";
import { buildCopilotSystemPrompt } from "@/features/agent/prompt";
import {
  getAiModel,
  getAiModelId,
  isAiConfigured,
} from "@/features/agent/provider";
import {
  type AiExecutionMode,
  aiChatRequestSchema,
} from "@/features/agent/schemas";
import { buildAiSdkTools, filterToolSetByScope } from "@/features/agent/tools";

export const maxDuration = 60;

function extractFirstText(message: UIMessage | undefined): string {
  if (!message) return "";
  for (const part of message.parts) {
    if (part.type === "text" && part.text.trim()) {
      return part.text.trim();
    }
  }
  return "";
}

export async function POST(request: Request) {
  if (!isAiConfigured()) {
    return Response.json(
      {
        error: "not_configured",
        message:
          "Prism AI is not configured yet. Set GOOGLE_GENERATIVE_AI_API_KEY in your environment to enable Gemini.",
      },
      { status: 503 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = aiChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "validation", message: "Invalid chat request payload." },
      { status: 400 },
    );
  }

  const { context, messages: rawMessages } = parsed.data;
  const authResult = await authorizeAgentRequest(context.workspaceSlug);
  if (!authResult.ok) {
    return authResult.response;
  }
  const { session, workspace } = authResult;

  const [settings, entitlements, memories] = await Promise.all([
    getWorkspaceAiSettings(workspace.id),
    getWorkspaceEntitlements(workspace.id),
    listAiMemories({
      organizationId: workspace.id,
      userId: session.user.id,
      includeWorkspace: true,
      limit: 20,
    }),
  ]);

  if (!settings.aiEnabled) {
    return Response.json(
      {
        error: "ai_disabled",
        message: "AI features are disabled by a workspace administrator.",
      },
      { status: 403 },
    );
  }

  const burst = await checkAiBurstRateLimit(
    workspace.id,
    session.user.id,
    entitlements.limits.burstLimitPerMinute,
  );
  if (!burst.allowed) {
    return Response.json(
      {
        error: "rate_limited",
        message: `Too many AI requests. Try again in ${burst.retryAfterSeconds}s.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(burst.retryAfterSeconds) },
      },
    );
  }

  const quota = await reserveAiCommandQuota(
    workspace.id,
    entitlements.limits.monthlyAiCommands,
    entitlements.usage.periodKey,
  );
  if (!quota.allowed) {
    return Response.json(
      {
        error: "quota_exceeded",
        message: `Monthly AI allowance reached (${entitlements.limits.monthlyAiCommands}/${entitlements.limits.monthlyAiCommands}).`,
        resetsAt: entitlements.usage.resetsAt,
      },
      { status: 402 },
    );
  }

  const effectiveMode: AiExecutionMode =
    parsed.data.mode === "auto_safe" &&
    entitlements.limits.allowAutoSafeMode &&
    settings.maxMode === "auto_safe"
      ? "auto_safe"
      : "ask";

  let threadId = parsed.data.threadId;
  let isNewThread = false;
  if (threadId) {
    const existing = await getAiThread(workspace.id, session.user.id, threadId);
    if (!existing) {
      await releaseAiCommandQuota(workspace.id, entitlements.usage.periodKey);
      return Response.json(
        { error: "not_found", message: "Conversation thread not found." },
        { status: 404 },
      );
    }
  } else {
    const created = await createAiThread({
      organizationId: workspace.id,
      userId: session.user.id,
      mode: effectiveMode,
      contextSnapshot: context,
    });
    threadId = created.id;
    isNewThread = true;
  }

  const startedAt = Date.now();
  const modelId = getAiModelId("fast");

  try {
    // Validation runs against the full tool set so history replay stays valid
    // across turns even when active route-scoped domains change.
    const toolCtx = {
      organizationId: workspace.id,
      workspaceSlug: workspace.slug,
      userId: session.user.id,
      threadId,
      mode: effectiveMode,
      planKey: entitlements.planKey,
      allowedToolTiers: entitlements.limits.allowedToolTiers,
    };
    const allTools = buildAiSdkTools(toolCtx, { includeAll: true });

    const validation = await safeValidateUIMessages({
      messages: rawMessages,
      tools: allTools,
    });
    if (!validation.success) {
      await releaseAiCommandQuota(workspace.id, entitlements.usage.periodKey);
      return Response.json(
        {
          error: "validation",
          message: "Invalid message payload.",
        },
        { status: 400 },
      );
    }

    const uiMessages: UIMessage[] = validation.data;
    const lastUserMessage = [...uiMessages]
      .reverse()
      .find((m) => m.role === "user");
    const lastUserText = extractFirstText(lastUserMessage);
    const tools = filterToolSetByScope(
      allTools,
      context.pathname,
      lastUserText,
    );

    if (lastUserMessage) {
      await appendAiMessage({
        threadId,
        organizationId: workspace.id,
        role: "user",
        parts: lastUserMessage.parts,
        titleFromFirstMessage:
          isNewThread || uiMessages.length === 1 ? lastUserText : undefined,
      });
    }

    const modelMessages = await convertToModelMessages(uiMessages);

    let latestUsage = { inputTokens: 0, outputTokens: 0, latencyMs: 0 };

    const visibleMemories = entitlements.limits.allowWorkspaceMemory
      ? memories
      : memories.filter((m) => m.scope === "user");

    const result = streamText({
      model: getAiModel("fast"),
      system: buildCopilotSystemPrompt({
        workspaceName: workspace.name,
        context,
        mode: effectiveMode,
        allowedTiers: entitlements.limits.allowedToolTiers,
        memories: visibleMemories,
      }),
      messages: modelMessages,
      tools,
      stopWhen: isStepCount(6),
      maxRetries: 1,
      providerOptions: {
        google: {
          thinkingConfig: {
            includeThoughts: true,
          },
        },
      },
      onFinish: async ({ usage, totalUsage }) => {
        const latencyMs = Date.now() - startedAt;
        const resolvedUsage = totalUsage ?? usage;
        const inputTokens = resolvedUsage?.inputTokens ?? 0;
        const outputTokens = resolvedUsage?.outputTokens ?? 0;
        latestUsage = { inputTokens, outputTokens, latencyMs };
        await recordAiUsage({
          organizationId: workspace.id,
          userId: session.user.id,
          model: modelId,
          inputTokens,
          outputTokens,
        }).catch((err) => {
          console.error("[ai] failed to record usage", err);
        });
      },
    });

    // Persist the exact UIMessage.parts shape (including tool outputs,
    // citations, and HITL proposal payloads) so reloading a thread from
    // history restores every card and citation cleanly.
    // Quota refunds are awaited inside onEnd (never fire-and-forget) so
    // serverless runtimes cannot exit before the UPDATE commits.
    let streamErrored = false;
    const uiStream = toUIMessageStream({
      stream: result.stream,
      tools,
      sendReasoning: true,
      originalMessages: uiMessages,
      onError: (error) => {
        streamErrored = true;
        console.error("[ai] stream error", error);
        if (error instanceof Error && error.message) {
          if (
            error.message.includes("503") ||
            /high demand|unavailable|overloaded/i.test(error.message)
          ) {
            return "Gemini is temporarily busy (high demand). Please retry in a few seconds — your quota was not charged.";
          }
          if (
            error.message.includes("429") ||
            /quota|rate limit/i.test(error.message)
          ) {
            return "Gemini rate limit reached. Please try again in a moment — your quota was not charged.";
          }
          if (env.NODE_ENV !== "production") {
            return error.message.slice(0, 220);
          }
        }
        return "Failed to generate a response. Your quota was not charged.";
      },
      onEnd: async ({ responseMessage, isAborted }) => {
        if (streamErrored) {
          await releaseAiCommandQuota(
            workspace.id,
            entitlements.usage.periodKey,
          ).catch((releaseErr) => {
            console.error(
              "[ai] failed to release quota after error",
              releaseErr,
            );
          });
          return;
        }
        if (isAborted || responseMessage.parts.length === 0) {
          return;
        }
        const hasVisibleContent = responseMessage.parts.some(
          (part) =>
            (part.type === "text" &&
              typeof part.text === "string" &&
              part.text.trim().length > 0) ||
            part.type.startsWith("tool-"),
        );
        if (!hasVisibleContent) {
          return;
        }
        await appendAiMessage({
          id: responseMessage.id || undefined,
          threadId,
          organizationId: workspace.id,
          role: "assistant",
          parts: responseMessage.parts,
          model: modelId,
          inputTokens: latestUsage.inputTokens,
          outputTokens: latestUsage.outputTokens,
          latencyMs: latestUsage.latencyMs,
        }).catch((err) => {
          console.error("[ai] failed to persist assistant message", err);
        });
      },
    });
    const response = createUIMessageStreamResponse({ stream: uiStream });
    response.headers.set("X-Prism-Thread-Id", threadId);
    response.headers.set("X-Prism-Quota-Used", String(quota.usedCount));
    response.headers.set(
      "X-Prism-Quota-Limit",
      String(entitlements.limits.monthlyAiCommands),
    );
    return response;
  } catch (error) {
    await releaseAiCommandQuota(workspace.id, entitlements.usage.periodKey);
    console.error("[ai] chat stream failed", error);
    return Response.json(
      {
        error: "provider_error",
        message: "Failed to generate a response. Your quota was not charged.",
      },
      { status: 500 },
    );
  }
}
