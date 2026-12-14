import {
  Ellipsis,
  type LucideIcon,
  OctagonAlert,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from "lucide-react";

// THE priority definition — the single source of truth for the scale.
// Value is the stored integer, label the display copy, icon the glyph
// language (Linear's: signal bars for high/medium/low, alert octagon for
// urgent, ellipsis for unset), color the optional hue — urgent is the only
// one that carries attention color because attention is what urgency means.
// Every consumer (rows, rails, dialogs, filters) derives from this array;
// adding or rewording a level is a data change in exactly one place.
export type PriorityDefinition = {
  value: number;
  label: string;
  icon: LucideIcon;
  color?: string;
};

const NO_PRIORITY: PriorityDefinition = {
  value: 0,
  label: "No priority",
  icon: Ellipsis,
};

export const PRIORITIES: readonly PriorityDefinition[] = [
  NO_PRIORITY,
  {
    value: 1,
    label: "Urgent",
    icon: OctagonAlert,
    color: "var(--priority-urgent)",
  },
  { value: 2, label: "High", icon: SignalHigh },
  { value: 3, label: "Medium", icon: SignalMedium },
  { value: 4, label: "Low", icon: SignalLow },
] as const;

export function priorityDefinition(value: number): PriorityDefinition {
  return PRIORITIES.find((entry) => entry.value === value) ?? NO_PRIORITY;
}

export const PRIORITY_LABELS: Record<number, string> = Object.fromEntries(
  PRIORITIES.map((entry) => [entry.value, entry.label]),
);

// The Select-shaped projection — every picker needs {value, label} pairs in
// canonical order; deriving them per-consumer was the duplication smell.
export const PRIORITY_OPTIONS = PRIORITIES.map((entry) => ({
  value: String(entry.value),
  label: entry.label,
}));
