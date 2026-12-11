import { Progress } from "@/components/shadcn-ui/progress";
import { cn } from "@/lib/utils";

// Domain-blind completion meter composed from the shadcn Progress primitive.
// Counts stay beside the bar so zero really means zero; callers decide
// whether a denominator of zero is meaningful in their domain.
export function ProgressBar({
  done,
  total,
  className,
}: {
  done: number;
  total: number;
  className?: string;
}) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Progress
        value={percent}
        aria-label={`${done} of ${total} complete`}
        className="w-24"
      />
      <span className="text-xs text-muted-foreground tabular-nums">
        {percent}%
      </span>
    </span>
  );
}
