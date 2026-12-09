import { db } from "@/db";
import { label, teamSettings, workflowState } from "@/db/schema";
import { deriveTeamKey, teamKeyCandidate } from "@/features/team/team-key";

// Bootstrap seed builders — deliberately free of server-only so the three
// callers that need them can all import from here: the auth hooks
// (lib/auth.ts), the backfill script (scripts/backfill-work-graph.ts), and
// the migration-time repair path. One implementation, no drift.
//
// Seed hues follow Linear's actual product palette: neutral grey for the
// not-started categories (backlog and todo differ in iconography, not hue),
// yellow in progress, green done, dark grey canceled.

const WORKFLOW_STATES = [
  {
    name: "Backlog",
    color: "#8A8F98",
    category: "backlog",
    position: 0,
    isDefault: true,
  },
  {
    name: "Todo",
    color: "#8A8F98",
    category: "unstarted",
    position: 0,
    isDefault: false,
  },
  {
    name: "In Progress",
    color: "#F0BF00",
    category: "started",
    position: 0,
    isDefault: false,
  },
  {
    name: "Done",
    color: "#27A644",
    category: "completed",
    position: 0,
    isDefault: false,
  },
  {
    name: "Canceled",
    color: "#6B7280",
    category: "canceled",
    position: 0,
    isDefault: false,
  },
] as const;

const WORKSPACE_LABELS = [
  { name: "Bug", color: "#EB5757" },
  { name: "Feature", color: "#5E6AD2" },
  { name: "Improvement", color: "#4EA7FC" },
] as const;

function isUniqueViolation(error: unknown, constraint: string): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === "23505" &&
    String((error as { message?: string }).message ?? "").includes(constraint)
  );
}

/**
 * Writes a team's domain half in one atomic batch: the team_settings row
 * (key + counter) and the five seeded workflow states. Idempotent by
 * design — a re-run skips existing rows, which is what makes the backfill
 * script a safe repair tool for teams orphaned by a hook failure.
 *
 * Key collisions retry up the candidate ladder (ENG → ENG2 → …). The
 * team_settings insert targets only its primary key for the do-nothing,
 * so an (organization_id, key) conflict on a *different* team still throws
 * and engages the retry — while a same-team re-run is silently absorbed.
 *
 * Failures throw. A team without settings is a broken team, not a missing
 * log line — the hook caller surfaces the failure rather than leaving the
 * user with a team that cannot number issues.
 */
export async function bootstrapTeamGraph(team: {
  id: string;
  organizationId: string;
  name: string;
}): Promise<{ key: string }> {
  const base = deriveTeamKey(team.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const key = teamKeyCandidate(base, attempt);
    try {
      await db.batch([
        db
          .insert(teamSettings)
          .values({
            teamId: team.id,
            organizationId: team.organizationId,
            key,
          })
          .onConflictDoNothing({ target: teamSettings.teamId }),
        db
          .insert(workflowState)
          .values(
            WORKFLOW_STATES.map((state) => ({
              id: crypto.randomUUID(),
              organizationId: team.organizationId,
              teamId: team.id,
              name: state.name,
              color: state.color,
              category: state.category,
              position: state.position,
              isDefault: state.isDefault,
            })),
          )
          // No target: any uniqueness conflict means the seed already
          // exists — a no-op for idempotent re-runs.
          .onConflictDoNothing(),
      ]);
      return { key };
    } catch (error) {
      if (
        isUniqueViolation(error, "team_settings_org_key_unique") &&
        attempt < 4
      ) {
        continue;
      }
      throw error;
    }
  }
  // Unreachable in practice (the loop either returns or throws), but the
  // type system needs the exhaustiveness.
  throw new Error(`Could not allocate a team key for "${team.name}"`);
}

/**
 * Seeds the workspace-level labels — Bug, Feature, Improvement, the set
 * that replaces an issue type field. Idempotent for the same reason as
 * the team graph: backfill re-runs must be safe.
 */
export async function seedWorkspaceLabels(organizationId: string) {
  await db
    .insert(label)
    .values(
      WORKSPACE_LABELS.map((seed) => ({
        id: crypto.randomUUID(),
        organizationId,
        name: seed.name,
        color: seed.color,
      })),
    )
    .onConflictDoNothing();
}
