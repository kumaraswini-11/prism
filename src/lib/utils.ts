export { cn } from "cn";

// Derives up to two uppercase initials from a display name or handle.
// Splits on whitespace and common handle separators: "maya.ui" → "MU".
export function getInitials(name: string): string {
  const words = name
    .trim()
    .split(/[\s.\-_]+/)
    .filter(Boolean);

  if (words.length === 0) {
    return "?";
  }

  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join("");
}

// The one short-date rendering for date-only strings ("2026-01-30") —
// "Jan 30". The T00:00:00 anchor is load-bearing: a bare `new Date(text)`
// parses date-only strings as UTC midnight, which renders as the previous
// day in negative-offset timezones. Anchoring to local noon-of-midnight
// keeps the rendered day the stored day everywhere.
export function formatDateShort(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
