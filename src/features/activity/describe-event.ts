import { PRIORITY_LABELS } from "@/features/issue/priority";

// Turns audit events into human sentences — exactly one place knows how to
// phrase them (the audit schema stores structured facts; new action types
// extend this map, never the schema). Shared by the workspace activity feed
// and the issue timeline, which is why it lives outside both features.
//
// Returns a list of phrases: an issue.updated event can carry several
// changes, and each is its own honest sentence. Phrases are written to
// follow an actor name — "Alice" + "moved this issue from Backlog to Done".

type DescribableEvent = {
  action: string;
  metadata: unknown;
};

type Change = {
  field?: string;
  from?: unknown;
  to?: unknown;
};

function snapshotName(value: unknown): string | null {
  if (typeof value === "string" && value.trim().length > 0) {
    return value;
  }
  if (
    typeof value === "object" &&
    value !== null &&
    "name" in value &&
    typeof (value as { name: unknown }).name === "string"
  ) {
    return (value as { name: string }).name;
  }
  return null;
}

function describeChange(change: Change): string {
  switch (change.field) {
    case "title":
      return "renamed this issue";
    case "description":
      return "edited the description";
    case "state": {
      const from = snapshotName(change.from);
      const to = snapshotName(change.to);
      if (from && to) {
        return `moved this issue from ${from} to ${to}`;
      }
      return "moved this issue";
    }
    case "assignee": {
      const to = snapshotName(change.to);
      const from = snapshotName(change.from);
      if (to) {
        return `assigned this issue to ${to}`;
      }
      if (from) {
        return `unassigned ${from}`;
      }
      return "changed the assignee";
    }
    case "project": {
      const to = snapshotName(change.to);
      if (to) {
        return `added this issue to project ${to}`;
      }
      return "removed this issue from its project";
    }
    case "cycle": {
      const to = snapshotName(change.to);
      if (to) {
        return `added this issue to ${to}`;
      }
      return "removed this issue from its cycle";
    }
    case "priority": {
      const to =
        typeof change.to === "number" ? PRIORITY_LABELS[change.to] : null;
      return to ? `set the priority to ${to}` : "changed the priority";
    }
    case "estimate":
      return change.to
        ? `estimated this issue at ${change.to} points`
        : "cleared the estimate";
    case "dueDate":
      return change.to ? "set a due date" : "cleared the due date";
    case "labels":
      return "updated the labels";
    default:
      return "updated this issue";
  }
}

// "timeline" phrases assume you are looking at the issue ("this issue");
// "feed" phrases must carry their own object reference, because the
// workspace feed offers no such context.
export function describeEvent(
  event: DescribableEvent,
  context: "timeline" | "feed" = "timeline",
): string[] {
  const metadata = (event.metadata ?? {}) as Record<string, unknown>;
  switch (event.action) {
    case "workspace.created":
      return ["created this workspace"];
    case "workspace.updated":
      return ["updated workspace settings"];
    case "member.invited":
      // Omit raw invitee email from the shared workspace feed to avoid
      // exposing PII to non-admin members.
      return [
        `invited a new member${metadata.role ? ` as ${metadata.role}` : ""}`,
      ];
    case "member.joined":
      return ["joined the workspace"];
    case "member.removed":
      if (metadata.self === true) return ["left the workspace"];
      return [`removed ${metadata.userName ?? "a member"}`];
    case "member.role_changed":
      return [`changed a member's role to ${metadata.to ?? "a new role"}`];
    case "member.invitation_canceled":
      return ["canceled a pending invitation"];
    case "member.invitation_resent":
      return ["resent a pending invitation"];
    case "team.created":
      return [`created team ${metadata.name ?? ""}`.trim()];
    case "team.updated":
      return [`renamed team ${metadata.name ?? ""}`.trim()];
    case "team.key_updated":
      return [
        `changed a team key from ${metadata.from ?? "?"} to ${metadata.to ?? "?"}`,
      ];
    case "team.archived":
      return ["archived a team"];
    case "team.unarchived":
      return ["unarchived a team"];
    case "team.deleted":
      return [`deleted team ${metadata.name ?? ""}`.trim()];
    case "team.member_added":
      return [
        `added ${metadata.userName ?? "a member"} to ${metadata.teamName ?? "a team"}`,
      ];
    case "team.member_removed":
      return [
        `removed ${metadata.userName ?? "a member"} from ${metadata.teamName ?? "a team"}`,
      ];
    case "project.created":
      return [`created project ${metadata.name ?? ""}`.trim()];
    case "project.updated":
      return [`updated project ${metadata.name ?? ""}`.trim()];
    case "project.archived":
      return [`archived project ${metadata.name ?? ""}`.trim()];
    case "cycle.created":
      return ["created a cycle"];
    case "cycle.updated":
      return ["edited a cycle"];
    case "cycle.activated":
      return ["activated a cycle"];
    case "cycle.completed": {
      const moved =
        typeof metadata.movedIssueCount === "number"
          ? metadata.movedIssueCount
          : 0;
      if (moved === 0) {
        return ["completed a cycle — everything was done"];
      }
      return [
        `completed a cycle — ${moved} unfinished ${moved === 1 ? "issue" : "issues"} rolled into the next one`,
      ];
    }
    case "issue.created": {
      if (context === "feed") {
        const title =
          typeof metadata.title === "string" ? ` "${metadata.title}"` : "";
        return [`created an issue${title}`];
      }
      return ["created this issue"];
    }
    case "issue.deleted": {
      const identifier =
        typeof metadata.identifier === "string"
          ? metadata.identifier
          : "an issue";
      const title =
        typeof metadata.title === "string" ? ` "${metadata.title}"` : "";
      return [`deleted issue ${identifier}${title}`];
    }
    case "issue.reordered":
      return ["reordered this issue"];
    case "issue.updated": {
      const changes = Array.isArray(metadata.changes)
        ? (metadata.changes as Change[])
        : [];
      if (changes.length === 0) {
        return ["updated this issue"];
      }
      return changes.map(describeChange);
    }
    case "comment.created":
      return ["commented"];
    default:
      // Unknown future actions degrade honestly — the raw action string is
      // more useful than silence while the product is young.
      return [event.action.split(".").join(" ")];
  }
}
