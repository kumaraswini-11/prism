// Pure priority vocabulary — single source of truth shared across domains
// (activity feed phrasing, issue rendering, validation) with zero UI/icon
// coupling so cross-domain readers never import from feature UI modules.
export const PRIORITY_LEVELS = [
  { value: 0, label: "No priority" },
  { value: 1, label: "Urgent" },
  { value: 2, label: "High" },
  { value: 3, label: "Medium" },
  { value: 4, label: "Low" },
] as const;

export type PriorityValue = (typeof PRIORITY_LEVELS)[number]["value"];

export const PRIORITY_LABELS: Record<number, string> = Object.fromEntries(
  PRIORITY_LEVELS.map((entry) => [entry.value, entry.label]),
);

// The Select-shaped projection — pickers need {value, label} pairs in
// canonical order.
export const PRIORITY_OPTIONS = PRIORITY_LEVELS.map((entry) => ({
  value: String(entry.value),
  label: entry.label,
}));
