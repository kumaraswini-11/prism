// THE workflow-category vocabulary — fixed by the domain model. Triage is
// part of the enum but deliberately not configurable in v1 because triage UI
// is deferred until intake/forms exist.
export const WORKFLOW_CATEGORIES = [
  { value: "triage", label: "Triage", configurable: false },
  { value: "backlog", label: "Backlog", configurable: true },
  { value: "unstarted", label: "Unstarted", configurable: true },
  { value: "started", label: "Started", configurable: true },
  { value: "completed", label: "Completed", configurable: true },
  { value: "canceled", label: "Canceled", configurable: true },
] as const;

export type WorkflowCategory = (typeof WORKFLOW_CATEGORIES)[number]["value"];
type ConfigurableCategoryEntry = Extract<
  (typeof WORKFLOW_CATEGORIES)[number],
  { configurable: true }
>;

export const CONFIGURABLE_WORKFLOW_CATEGORIES = WORKFLOW_CATEGORIES.filter(
  (category): category is ConfigurableCategoryEntry => category.configurable,
);

export type ConfigurableWorkflowCategory =
  (typeof CONFIGURABLE_WORKFLOW_CATEGORIES)[number]["value"];

export const CONFIGURABLE_WORKFLOW_CATEGORY_VALUES =
  CONFIGURABLE_WORKFLOW_CATEGORIES.map((category) => category.value) as [
    "backlog",
    "unstarted",
    "started",
    "completed",
    "canceled",
  ];

export const WORKFLOW_CATEGORY_LABELS = Object.fromEntries(
  WORKFLOW_CATEGORIES.map((category) => [category.value, category.label]),
) as Record<WorkflowCategory, string>;

// Runtime values derive from the same entries; the tuple assertion is what
// pgEnum and z.enum need for their non-empty-tuple types.
export const WORKFLOW_CATEGORY_VALUES = WORKFLOW_CATEGORIES.map(
  (category) => category.value,
) as ["triage", "backlog", "unstarted", "started", "completed", "canceled"];

export const WORKFLOW_CATEGORY_ORDER = WORKFLOW_CATEGORY_VALUES;
