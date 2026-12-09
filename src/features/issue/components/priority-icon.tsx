import {
  Ellipsis,
  OctagonAlert,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from "lucide-react";

import { cn } from "@/lib/utils";

export { PRIORITY_LABELS } from "@/features/issue/priority";

// Linear's priority language: signal bars for high/medium/low, a filled
// alert octagon for urgent, an ellipsis for unset. Urgent is the only one
// with a hue — attention is exactly what urgency means.
export function PriorityIcon({
  priority,
  className,
}: {
  priority: number;
  className?: string;
}) {
  const cls = cn("size-3.5 shrink-0", className);
  switch (priority) {
    case 1:
      return (
        <OctagonAlert
          aria-label="Urgent"
          className={cls}
          style={{ color: "#FC7840" }}
        />
      );
    case 2:
      return <SignalHigh aria-label="High priority" className={cls} />;
    case 3:
      return <SignalMedium aria-label="Medium priority" className={cls} />;
    case 4:
      return <SignalLow aria-label="Low priority" className={cls} />;
    default:
      return (
        <Ellipsis
          aria-label="No priority"
          className={cn(cls, "text-muted-foreground")}
        />
      );
  }
}
