import { formatDistanceToNow } from "date-fns";
import { Activity } from "lucide-react";

import { EmptyState } from "@/components/empty-state";
import { describeEvent } from "@/features/activity/describe-event";

type ActivityEvent = {
  id: string;
  action: string;
  actorType: string;
  actorName: string | null;
  entityType: string | null;
  metadata: unknown;
  createdAt: Date;
};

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
            <span className="text-muted-foreground">
              {describeEvent(event, "feed").join(" ")}
            </span>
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
