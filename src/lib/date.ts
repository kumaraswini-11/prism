// Cycle and issue due dates are date-only values. Anchor comparisons to the
// UTC calendar day so no server/browser timezone ever shifts the answer.
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

// v1 has no user locale/timezone preference. Formatting must still be
// deterministic because client components are server-rendered before hydrate:
// an environment-dependent locale or timezone is a hydration mismatch waiting
// to happen. Until real localization lands, every user-visible date uses one
// explicit locale and UTC calendar arithmetic.
const DATE_SHORT_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const TIMESTAMP_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const TIMESTAMP_DATE_TIME_FORMATTER = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC",
  timeZoneName: "short",
});

// The one short rendering for date-only strings ("2026-01-30") — "Jan 30".
export function formatDateShort(date: string): string {
  return DATE_SHORT_FORMATTER.format(new Date(`${date}T00:00:00Z`));
}

// UTC date for timestamps whose time of day is noise ("Jan 30, 2026").
export function formatTimestampDate(value: Date): string {
  return TIMESTAMP_DATE_FORMATTER.format(value);
}

// UTC timestamp for security/audit-style rows ("Jan 30, 2026, 4:15 PM UTC").
export function formatTimestampDateTime(value: Date): string {
  return TIMESTAMP_DATE_TIME_FORMATTER.format(value);
}
