import "server-only";

import { embed, embedMany } from "ai";

import {
  collectWorkspaceDocumentsToEmbed,
  upsertDocumentEmbeddings,
} from "@/data/ai-rag";
import {
  AI_EMBEDDING_DIMENSIONS,
  getEmbeddingModel,
} from "@/features/agent/provider";

const EMBED_BATCH_SIZE = 50;

export async function embedQueryText(
  text: string,
  taskType: "RETRIEVAL_QUERY" | "SEMANTIC_SIMILARITY" = "RETRIEVAL_QUERY",
): Promise<number[]> {
  const { embedding } = await embed({
    model: getEmbeddingModel(),
    value: text.trim().slice(0, 2000),
    providerOptions: {
      google: {
        outputDimensionality: AI_EMBEDDING_DIMENSIONS,
        taskType,
      },
    },
  });
  return embedding;
}

// Incremental sync: skips unchanged documents via contentHash and embeds in
// bounded batches so latency and API spend stay predictable. Phase 4 Inngest
// will call this exact helper asynchronously on domain events.
export async function syncWorkspaceEmbeddings({
  organizationId,
  workspaceSlug,
  limitPerType = 100,
}: {
  organizationId: string;
  workspaceSlug: string;
  limitPerType?: number;
}): Promise<{ indexed: number; skippedOrUpToDate: boolean }> {
  const candidates = await collectWorkspaceDocumentsToEmbed({
    organizationId,
    workspaceSlug,
    limitPerType,
  });
  if (candidates.length === 0) {
    return { indexed: 0, skippedOrUpToDate: true };
  }

  let indexed = 0;
  for (let i = 0; i < candidates.length; i += EMBED_BATCH_SIZE) {
    const batch = candidates.slice(i, i + EMBED_BATCH_SIZE);
    const { embeddings } = await embedMany({
      model: getEmbeddingModel(),
      values: batch.map((item) => item.content),
      maxParallelCalls: 2,
      providerOptions: {
        google: {
          outputDimensionality: AI_EMBEDDING_DIMENSIONS,
          taskType: "RETRIEVAL_DOCUMENT",
        },
      },
    });

    const rows = batch.map((item, idx) => ({
      ...item,
      embedding: embeddings[idx] ?? [],
    }));
    indexed += await upsertDocumentEmbeddings(
      rows.filter((r) => r.embedding.length === AI_EMBEDDING_DIMENSIONS),
    );
  }

  return { indexed, skippedOrUpToDate: false };
}
