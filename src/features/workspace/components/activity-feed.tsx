import { formatDistanceToNow } from "date-fns";
import { Activity } from "lucide-react";

import { EmptyState } from "@/components/empty-state";

type ActivityEvent = {
  id: string;
  action: string;
  actorType: string;
  actorName: string | null;
  entityType: string | null;
  metadata: unknown;
  createdAt: Date;
};

// Renders the audit trail as human sentences. The audit schema stores
// structured facts; this is exactly one place that knows how to phrase
// them — new action types extend the map, never the schema.
function describe(event: ActivityEvent): string {
  const metadata = (event.metadata ?? {}) as Record<string, unknown>;
  switch (event.action) {
    case "workspace.created":
      return "created this workspace";
    case "member.invited":
      return `invited ${metadata.email ?? "someone"}${
        metadata.role ? ` as ${metadata.role}` : ""
      }`;
    case "member.joined":
      return "joined the workspace";
    case "member.removed":
      return "removed a member";
    default:
      // Unknown future actions degrade honestly — the raw action string is
      // more useful than silence while the product is young.
      return event.action.split(".").join(" ");
  }
}

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  if (events.length === 0) {
    return (
      <EmptyState
        icon={Activity}
        title="No activity yet"
        description="Workspace events — invitations, new members, changes — will appear here."
      />
    );
  }

  return (
    <ul className="flex flex-col">
      {events.map((event) => (
        <li
          key={event.id}
          className="flex items-baseline justify-between gap-4 border-b py-2.5 text-sm last:border-0"
        >
          <p className="min-w-0">
            <span className="font-medium">
              {event.actorName ?? "A former member"}
            </span>{" "}
            <span className="text-muted-foreground">{describe(event)}</span>
          </p>
          <time
            dateTime={event.createdAt.toISOString()}
            className="shrink-0 text-xs text-muted-foreground"
          >
            {formatDistanceToNow(event.createdAt, { addSuffix: true })}
          </time>
        </li>
      ))}
    </ul>
  );
}
