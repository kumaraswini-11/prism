import {
  createSerializer,
  parseAsArrayOf,
  parseAsInteger,
  parseAsString,
} from "nuqs/server";

// THE URL filter contract — spec 004, Movement 1 lock. One namespace, one
// module: server reads parse raw searchParams through these same parser
// objects (parsers are pure functions, environment-agnostic), client
// controls write through useQueryStates with the same map. The two sides
// cannot drift because they share this single definition.
//
// Schema: ?state=<id,csv>&assignee=<userId,csv>&label=<id,csv>
//         &priority=<0-4,csv>&project=<id>&cycle=<id>&sort=<field>-<asc|desc>
//         &display=<list|board>
// Absent param = unfiltered. `view` (saved views) joins in Movement 3.5.

export const filterParsers = {
  state: parseAsArrayOf(parseAsString),
  assignee: parseAsArrayOf(parseAsString),
  label: parseAsArrayOf(parseAsString),
  priority: parseAsArrayOf(parseAsInteger),
  project: parseAsString,
  cycle: parseAsString,
  sort: parseAsString,
  display: parseAsString,
};

export const serializeFilters = createSerializer(filterParsers);

export type IssueFilters = {
  state: string[] | null;
  assignee: string[] | null;
  label: string[] | null;
  priority: number[] | null;
  project: string | null;
  cycle: string | null;
  sort: string | null;
  display: string | null;
};

// Server-side: raw searchParams values (string | string[] | undefined)
// through the same parsers. nuqs array parsers accept the csv form the
// client writes; multi-value arrays from hand-edited URLs are joined first.
export function parseIssueFilters(
  searchParams: Record<string, string | string[] | undefined>,
): IssueFilters {
  const normalize = (value: string | string[] | undefined) =>
    Array.isArray(value) ? value.join(",") : value;
  return {
    state: filterParsers.state.parse(normalize(searchParams.state) ?? ""),
    assignee: filterParsers.assignee.parse(
      normalize(searchParams.assignee) ?? "",
    ),
    label: filterParsers.label.parse(normalize(searchParams.label) ?? ""),
    priority: filterParsers.priority.parse(
      normalize(searchParams.priority) ?? "",
    ),
    project: filterParsers.project.parse(normalize(searchParams.project) ?? ""),
    cycle: filterParsers.cycle.parse(normalize(searchParams.cycle) ?? ""),
    sort: filterParsers.sort.parse(normalize(searchParams.sort) ?? ""),
    display: filterParsers.display.parse(normalize(searchParams.display) ?? ""),
  };
}

// Count of active filters — the filter bar's honest summary affordance.
export function activeFilterCount(filters: IssueFilters): number {
  let count = 0;
  if (filters.state?.length) count += 1;
  if (filters.assignee?.length) count += 1;
  if (filters.label?.length) count += 1;
  if (filters.priority?.length) count += 1;
  if (filters.project) count += 1;
  if (filters.cycle) count += 1;
  return count;
}

// nuqs round-trips absence as empty arrays ([]) rather than null, and its
// serializer then writes the keys back as empty noise (?state=&label=…).
// Canonical form strips the empty — one normalizer shared by comparison
// and by what gets stored on a saved view, so the two can never drift.
export function normalizeForSerialization(filters: IssueFilters) {
  const cleanArray = <T>(value: T[] | null): T[] | null =>
    value && value.length > 0 ? value : null;
  return {
    state: cleanArray(filters.state),
    assignee: cleanArray(filters.assignee),
    label: cleanArray(filters.label),
    priority: cleanArray(filters.priority),
    project: filters.project || null,
    cycle: filters.cycle || null,
    sort: filters.sort || null,
    display: filters.display || null,
  };
}
