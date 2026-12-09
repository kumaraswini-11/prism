import { cn } from "@/lib/utils";

// The toggleable label chip — one visual language for picking labels,
// whether the toggle stages locally (create dialog) or commits
// immediately (detail rail). Behavior stays with the caller; only the
// rendering is shared.
export function LabelChip({
  name,
  color,
  active,
  disabled,
  onClick,
}: {
  name: string;
  color: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        active
          ? "border-transparent bg-accent font-medium"
          : "text-muted-foreground hover:bg-accent/50",
      )}
    >
      <span
        aria-hidden="true"
        className="size-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      {name}
    </button>
  );
}
