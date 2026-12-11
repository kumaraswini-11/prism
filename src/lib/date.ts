// Cycle and issue due dates are date-only values. Anchor comparisons to the
// UTC calendar day so no server/browser timezone ever shifts the answer.
export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
