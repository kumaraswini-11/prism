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
  decorative = false,
}: {
  priority: number;
  className?: string;
  // Decorative when adjacent text already names the priority (select items,
  // labeled rows) — otherwise the glyph is the only carrier and must expose
  // its name to AT: role="img" is what makes aria-label on an svg reliable.
  decorative?: boolean;
}) {
  const definition = priorityDefinition(priority);
  const Icon = definition.icon;
  return (
    <Icon
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : definition.label}
      aria-hidden={decorative || undefined}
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
        <PriorityIcon priority={entry.value} decorative />
        {entry.label}
      </span>
    </SelectItem>
  ));
}
