// Project health vocabulary and its visual encoding — one source shared by
// the update composer and every read-only health marker.
export const PROJECT_HEALTH = [
  { value: "on_track", label: "On track", color: "#10b981" },
  { value: "at_risk", label: "At risk", color: "#f59e0b" },
  { value: "off_track", label: "Off track", color: "#ef4444" },
] as const;

export type ProjectHealthValue = (typeof PROJECT_HEALTH)[number]["value"];

export function projectHealthPresentation(value: ProjectHealthValue) {
  return PROJECT_HEALTH.find((health) => health.value === value);
}
