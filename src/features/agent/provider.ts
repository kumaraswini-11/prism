import "server-only";

import { createGoogle } from "@ai-sdk/google";

import { env } from "@/env";

export function isAiConfigured(): boolean {
  return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
}

export function getAiModelId(tier: "fast" | "smart" = "fast"): string {
  return tier === "smart" ? env.AI_MODEL_SMART : env.AI_MODEL_FAST;
}

// Lazy provider creation so non-AI boots, typegen, and CI never fail when
// GOOGLE_GENERATIVE_AI_API_KEY is absent. Per Gemini 3/4 official docs, never
// send deprecated sampling parameters (temperature / top_p / top_k).
export function getAiModel(tier: "fast" | "smart" = "fast") {
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured.");
  }
  const google = createGoogle({
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
  });
  return google(getAiModelId(tier));
}
