// THE project-status vocabulary — fixed by the domain model (Linear-style
// lifecycle; archived is orthogonal, not a status). Every consumer — the
// pgEnum, server-action validation, the edit dialog's picker, list badges —
// derives from this array; rewording or reordering is a data change in
// exactly one place.
export const PROJECT_STATUSES = [
  { value: "backlog", label: "Backlog" },
  { value: "planned", label: "Planned" },
  { value: "started", label: "Started" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Completed" },
  { value: "canceled", label: "Canceled" },
] as const;

export type ProjectStatus = (typeof PROJECT_STATUSES)[number]["value"];

export const PROJECT_STATUS_VALUES = PROJECT_STATUSES.map(
  (status) => status.value,
) as ["backlog", "planned", "started", "paused", "completed", "canceled"];

export const PROJECT_STATUS_LABELS = Object.fromEntries(
  PROJECT_STATUSES.map((status) => [status.value, status.label]),
) as Record<ProjectStatus, string>;

// The Select-shaped projection — pickers need {value, label} pairs in
// canonical order.
export const PROJECT_STATUS_OPTIONS = PROJECT_STATUSES.map((status) => ({
  value: status.value,
  label: status.label,
}));
