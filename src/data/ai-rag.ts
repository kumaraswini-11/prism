import "server-only";

import { createHash } from "node:crypto";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  aiDocumentEmbedding,
  comment,
  issue,
  project,
  projectUpdate,
  teamSettings,
} from "@/db/schema";

export type RagSourceType = "issue" | "comment" | "project" | "project_update";

export type RagDocumentCandidate = {
  organizationId: string;
  sourceType: RagSourceType;
  sourceId: string;
  label: string;
  href: string;
  content: string;
  contentHash: string;
};

export type RagSearchHit = {
  sourceType: RagSourceType;
  sourceId: string;
  label: string;
  href: string;
  content: string;
  rrfScore: number;
  vectorRank: number | null;
  ftsRank: number | null;
};

export function hashDocumentContent(content: string): string {
  return createHash("sha256").update(content).digest("hex");
}

function toVectorLiteral(embedding: number[]): string {
  return `[${embedding.join(",")}]`;
}

// Collect bounded workspace documents ready for incremental embedding sync.
// Unchanged records (matching contentHash) are skipped so reindexing stays
// fast and inexpensive.
export async function collectWorkspaceDocumentsToEmbed({
  organizationId,
  workspaceSlug,
  limitPerType = 100,
}: {
  organizationId: string;
  workspaceSlug: string;
  limitPerType?: number;
}): Promise<RagDocumentCandidate[]> {
  const [issues, comments, projects, updates, existingHashes] =
    await Promise.all([
      db
        .select({
          id: issue.id,
          number: issue.number,
          title: issue.title,
          description: issue.description,
          teamKey: teamSettings.key,
        })
        .from(issue)
        .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
        .where(eq(issue.organizationId, organizationId))
        .orderBy(desc(issue.updatedAt))
        .limit(limitPerType),
      db
        .select({
          id: comment.id,
          issueId: comment.issueId,
          body: comment.body,
          number: issue.number,
          teamKey: teamSettings.key,
        })
        .from(comment)
        .innerJoin(issue, eq(issue.id, comment.issueId))
        .innerJoin(teamSettings, eq(teamSettings.teamId, issue.teamId))
        .where(eq(comment.organizationId, organizationId))
        .orderBy(desc(comment.createdAt))
        .limit(limitPerType),
      db
        .select({
          id: project.id,
          name: project.name,
          description: project.description,
          status: project.status,
        })
        .from(project)
        .where(
          and(
            eq(project.organizationId, organizationId),
            isNull(project.archivedAt),
          ),
        )
        .orderBy(desc(project.updatedAt))
        .limit(limitPerType),
      db
        .select({
          id: projectUpdate.id,
          projectId: projectUpdate.projectId,
          projectName: project.name,
          health: projectUpdate.health,
          body: projectUpdate.body,
        })
        .from(projectUpdate)
        .innerJoin(project, eq(project.id, projectUpdate.projectId))
        .where(eq(projectUpdate.organizationId, organizationId))
        .orderBy(desc(projectUpdate.createdAt))
        .limit(limitPerType),
      db
        .select({
          sourceType: aiDocumentEmbedding.sourceType,
          sourceId: aiDocumentEmbedding.sourceId,
          contentHash: aiDocumentEmbedding.contentHash,
        })
        .from(aiDocumentEmbedding)
        .where(eq(aiDocumentEmbedding.organizationId, organizationId)),
    ]);

  const hashMap = new Map(
    existingHashes.map((row) => [
      `${row.sourceType}:${row.sourceId}`,
      row.contentHash,
    ]),
  );

  const candidates: RagDocumentCandidate[] = [];
  const pushIfChanged = (
    sourceType: RagSourceType,
    sourceId: string,
    label: string,
    href: string,
    rawContent: string,
  ) => {
    const content = rawContent.trim().slice(0, 4000);
    if (!content) return;
    const contentHash = hashDocumentContent(content);
    if (hashMap.get(`${sourceType}:${sourceId}`) === contentHash) {
      return;
    }
    candidates.push({
      organizationId,
      sourceType,
      sourceId,
      label,
      href,
      content,
      contentHash,
    });
  };

  for (const row of issues) {
    const key = `${row.teamKey}-${row.number}`;
    pushIfChanged(
      "issue",
      row.id,
      key,
      `/${workspaceSlug}/issues/${key}`,
      `${key}: ${row.title}${row.description ? `\n${row.description}` : ""}`,
    );
  }
  for (const row of comments) {
    const key = `${row.teamKey}-${row.number}`;
    pushIfChanged(
      "comment",
      row.id,
      `${key} comment`,
      `/${workspaceSlug}/issues/${key}`,
      `Comment on ${key}: ${row.body}`,
    );
  }
  for (const row of projects) {
    pushIfChanged(
      "project",
      row.id,
      row.name,
      `/${workspaceSlug}/projects/${row.id}`,
      `Project ${row.name} (${row.status})${row.description ? `\n${row.description}` : ""}`,
    );
  }
  for (const row of updates) {
    pushIfChanged(
      "project_update",
      row.id,
      `${row.projectName} update`,
      `/${workspaceSlug}/projects/${row.projectId}`,
      `Update on ${row.projectName} [${row.health}]: ${row.body}`,
    );
  }

  return candidates;
}

const EMBED_UPSERT_CHUNK_SIZE = 50;

export async function upsertDocumentEmbeddings(
  rows: (RagDocumentCandidate & { embedding: number[] })[],
): Promise<number> {
  if (rows.length === 0) return 0;
  // Multi-row chunked upsert keeps Neon HTTP round trips at O(N/50) instead of O(N).
  for (let i = 0; i < rows.length; i += EMBED_UPSERT_CHUNK_SIZE) {
    const chunk = rows.slice(i, i + EMBED_UPSERT_CHUNK_SIZE);
    await db
      .insert(aiDocumentEmbedding)
      .values(
        chunk.map((row) => ({
          id: crypto.randomUUID(),
          organizationId: row.organizationId,
          sourceType: row.sourceType,
          sourceId: row.sourceId,
          label: row.label,
          href: row.href,
          content: row.content,
          contentHash: row.contentHash,
          embedding: row.embedding,
        })),
      )
      .onConflictDoUpdate({
        target: [
          aiDocumentEmbedding.organizationId,
          aiDocumentEmbedding.sourceType,
          aiDocumentEmbedding.sourceId,
        ],
        set: {
          label: sql`excluded.label`,
          href: sql`excluded.href`,
          content: sql`excluded.content`,
          contentHash: sql`excluded.content_hash`,
          embedding: sql`excluded.embedding`,
          updatedAt: new Date(),
        },
      });
  }
  return rows.length;
}

export async function getStoredEmbedding(
  organizationId: string,
  sourceType: RagSourceType,
  sourceId: string,
) {
  const rows = await db
    .select({
      embedding: aiDocumentEmbedding.embedding,
      label: aiDocumentEmbedding.label,
    })
    .from(aiDocumentEmbedding)
    .where(
      and(
        eq(aiDocumentEmbedding.organizationId, organizationId),
        eq(aiDocumentEmbedding.sourceType, sourceType),
        eq(aiDocumentEmbedding.sourceId, sourceId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

// Single-round-trip Hybrid Search (pgvector cosine + Postgres FTS + RRF).
// Mandatory organization_id filter executes inside both CTEs before ranking so
// cross-tenant leakage is structurally impossible.
export async function hybridSearchDocuments({
  organizationId,
  query,
  queryEmbedding,
  sourceTypes,
  excludeSourceId,
  limit = 8,
  rrfK = 60,
}: {
  organizationId: string;
  query: string;
  queryEmbedding: number[];
  sourceTypes?: RagSourceType[];
  excludeSourceId?: string;
  limit?: number;
  rrfK?: number;
}): Promise<RagSearchHit[]> {
  const vectorLiteral = toVectorLiteral(queryEmbedding);
  const typeClause =
    sourceTypes && sourceTypes.length > 0
      ? sql`AND source_type IN (${sql.join(
          sourceTypes.map((t) => sql`${t}`),
          sql`, `,
        )})`
      : sql``;
  const excludeClause = excludeSourceId
    ? sql`AND source_id <> ${excludeSourceId}`
    : sql``;

  const result = await db.execute<{
    source_type: RagSourceType;
    source_id: string;
    label: string;
    href: string;
    content: string;
    rrf_score: number;
    vector_rank: number | null;
    fts_rank: number | null;
  }>(sql`
    WITH vector_matches AS (
      SELECT
        source_type,
        source_id,
        label,
        href,
        content,
        row_number() OVER (ORDER BY embedding <=> ${vectorLiteral}::vector ASC) AS rank
      FROM ai_document_embedding
      WHERE organization_id = ${organizationId}
        ${typeClause}
        ${excludeClause}
      ORDER BY embedding <=> ${vectorLiteral}::vector ASC
      LIMIT 20
    ),
    fts_matches AS (
      SELECT
        source_type,
        source_id,
        label,
        href,
        content,
        row_number() OVER (
          ORDER BY ts_rank_cd(to_tsvector('english', content), websearch_to_tsquery('english', ${query})) DESC
        ) AS rank
      FROM ai_document_embedding
      WHERE organization_id = ${organizationId}
        ${typeClause}
        ${excludeClause}
        AND to_tsvector('english', content) @@ websearch_to_tsquery('english', ${query})
      LIMIT 20
    )
    SELECT
      COALESCE(v.source_type, f.source_type) AS source_type,
      COALESCE(v.source_id, f.source_id) AS source_id,
      COALESCE(v.label, f.label) AS label,
      COALESCE(v.href, f.href) AS href,
      COALESCE(v.content, f.content) AS content,
      (
        COALESCE(1.0 / (${rrfK} + v.rank), 0) +
        COALESCE(1.0 / (${rrfK} + f.rank), 0)
      )::float8 AS rrf_score,
      v.rank::int AS vector_rank,
      f.rank::int AS fts_rank
    FROM vector_matches v
    FULL OUTER JOIN fts_matches f
      ON v.source_type = f.source_type AND v.source_id = f.source_id
    ORDER BY rrf_score DESC
    LIMIT ${limit}
  `);

  return result.rows.map((row) => ({
    sourceType: row.source_type,
    sourceId: row.source_id,
    label: row.label,
    href: row.href,
    content: row.content,
    rrfScore: Number(row.rrf_score),
    vectorRank: row.vector_rank,
    ftsRank: row.fts_rank,
  }));
}

export async function getIndexedDocumentCount(
  organizationId: string,
): Promise<number> {
  const result = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(aiDocumentEmbedding)
    .where(eq(aiDocumentEmbedding.organizationId, organizationId));
  return result[0]?.total ?? 0;
}

export async function deleteSourceEmbeddings(
  organizationId: string,
  sourceType: RagSourceType,
  sourceIds: string[],
) {
  if (sourceIds.length === 0) return;
  await db
    .delete(aiDocumentEmbedding)
    .where(
      and(
        eq(aiDocumentEmbedding.organizationId, organizationId),
        eq(aiDocumentEmbedding.sourceType, sourceType),
        inArray(aiDocumentEmbedding.sourceId, sourceIds),
      ),
    );
}
