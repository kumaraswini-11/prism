import { LayoutGrid, List, type LucideIcon } from "lucide-react";

// THE view definition — the single source of truth for how issue sets can
// be rendered. Same mental model as priority.ts: one ordered collection,
// consumers (the toggle, URL parsing, future table/calendar surfaces)
// derive everything from it. Adding a view is a data change here plus its
// rendering branch — the toggle and URL contract never need to know.
export type ViewDefinition = {
  value: string;
  label: string;
  icon: LucideIcon;
};

export const ISSUE_VIEWS: readonly ViewDefinition[] = [
  { value: "list", label: "List", icon: List },
  { value: "board", label: "Board", icon: LayoutGrid },
] as const;

export const DEFAULT_ISSUE_VIEW = "list";
