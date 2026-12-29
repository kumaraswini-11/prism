import "server-only";

import { createGoogle } from "@ai-sdk/google";

import { env } from "@/env";

export const AI_EMBEDDING_DIMENSIONS = 768;

export function isAiConfigured(): boolean {
  return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
}

export function getAiModelId(tier: "fast" | "smart" = "fast"): string {
  return tier === "smart" ? env.AI_MODEL_SMART : env.AI_MODEL_FAST;
}

export function getEmbeddingModelId(): string {
  return env.AI_EMBEDDING_MODEL;
}

function getGoogleProvider() {
  if (!env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured.");
  }
  return createGoogle({
    apiKey: env.GOOGLE_GENERATIVE_AI_API_KEY,
  });
}

// Lazy provider creation so non-AI boots, typegen, and CI never fail when
// GOOGLE_GENERATIVE_AI_API_KEY is absent. Per Gemini 3/4 official docs, never
// send deprecated sampling parameters (temperature / top_p / top_k).
export function getAiModel(tier: "fast" | "smart" = "fast") {
  return getGoogleProvider()(getAiModelId(tier));
}

export function getEmbeddingModel() {
  return getGoogleProvider().embeddingModel(getEmbeddingModelId());
}
