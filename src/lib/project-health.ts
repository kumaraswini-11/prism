// Project health vocabulary and its visual encoding — one source shared by
// the update composer and every read-only health marker. Colors reference
// the theme's chart/destructive tokens (documented in globals.css as the
// "Cycle & Health Series") so dark mode adapts them; never raw hex.
export const PROJECT_HEALTH = [
  { value: "on_track", label: "On track", color: "var(--chart-2)" },
  { value: "at_risk", label: "At risk", color: "var(--chart-3)" },
  { value: "off_track", label: "Off track", color: "var(--destructive)" },
] as const;

export type ProjectHealthValue = (typeof PROJECT_HEALTH)[number]["value"];

export const PROJECT_HEALTH_VALUES = PROJECT_HEALTH.map(
  (health) => health.value,
) as ["on_track", "at_risk", "off_track"];

export function projectHealthPresentation(value: ProjectHealthValue) {
  return PROJECT_HEALTH.find((health) => health.value === value);
}
