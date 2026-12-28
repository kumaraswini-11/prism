import "server-only";

import { eq } from "drizzle-orm";
import { cache } from "react";

import { db } from "@/db";
import { aiUsageLedger, workspaceAiSettings } from "@/db/schema";

export type WorkspaceAiSettingsDto = {
  aiEnabled: boolean;
  maxMode: "ask" | "auto_safe";
  monthlyTokenBudget: number | null;
  allowVoice: boolean;
  allowMcp: boolean;
};

export const getWorkspaceAiSettings = cache(
  async (organizationId: string): Promise<WorkspaceAiSettingsDto> => {
    const rows = await db
      .select()
      .from(workspaceAiSettings)
      .where(eq(workspaceAiSettings.organizationId, organizationId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return {
        aiEnabled: true,
        maxMode: "auto_safe",
        monthlyTokenBudget: null,
        allowVoice: true,
        allowMcp: false,
      };
    }
    return {
      aiEnabled: row.aiEnabled,
      maxMode: row.maxMode === "ask" ? "ask" : "auto_safe",
      monthlyTokenBudget: row.monthlyTokenBudget,
      allowVoice: row.allowVoice,
      allowMcp: row.allowMcp,
    };
  },
);

export async function recordAiUsage({
  organizationId,
  userId,
  feature = "copilot_chat",
  model,
  inputTokens,
  outputTokens,
  estimatedCostUsd = "0",
}: {
  organizationId: string;
  userId: string | null;
  feature?: string;
  model: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd?: string;
}): Promise<void> {
  await db.insert(aiUsageLedger).values({
    id: crypto.randomUUID(),
    organizationId,
    userId,
    feature,
    model,
    inputTokens: Math.max(0, Math.round(inputTokens)),
    outputTokens: Math.max(0, Math.round(outputTokens)),
    estimatedCostUsd,
  });
}
