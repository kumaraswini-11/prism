import { SelectItem } from "@/components/shadcn-ui/select";
import { PRIORITIES, priorityDefinition } from "@/features/issue/priority";
import { cn } from "@/lib/utils";

export {
  PRIORITIES,
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
} from "@/features/issue/priority";

// The consistent-chrome renderer for the canonical priority definition —
// fixed size, shrink behavior, muted treatment for unset. The glyph and
// color themselves come from priority.ts; this component owns only how
// they are presented inside layouts.
export function PriorityIcon({
  priority,
  className,
}: {
  priority: number;
  className?: string;
}) {
  const definition = priorityDefinition(priority);
  const Icon = definition.icon;
  return (
    <Icon
      aria-label={definition.label}
      className={cn(
        "size-3.5 shrink-0",
        priority === 0 && "text-muted-foreground",
        className,
      )}
      style={definition.color ? { color: definition.color } : undefined}
    />
  );
}

// The rendered options half of the same contract — icon plus label inside
// each SelectItem. Select needs both the items projection (for the closed
// trigger label) and these children (for the open list); centralizing both
// is what makes "five places know the scale" collapse into one.
export function PrioritySelectItems() {
  return PRIORITIES.map((entry) => (
    <SelectItem key={entry.value} value={String(entry.value)}>
      <span className="flex items-center gap-2">
        <PriorityIcon priority={entry.value} />
        {entry.label}
      </span>
    </SelectItem>
  ));
}
