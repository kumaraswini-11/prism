import {
  Ellipsis,
  type LucideIcon,
  OctagonAlert,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from "lucide-react";

import { PRIORITY_LEVELS, type PriorityValue } from "@/lib/priority";

export { PRIORITY_LABELS, PRIORITY_OPTIONS } from "@/lib/priority";

// Visual icon/color mapping for the canonical priority vocabulary in
// `@/lib/priority`. Urgent is the only level with attention color.
export type PriorityDefinition = {
  value: PriorityValue;
  label: string;
  icon: LucideIcon;
  color?: string;
};

const PRIORITY_VISUALS: Record<
  PriorityValue,
  { icon: LucideIcon; color?: string }
> = {
  0: { icon: Ellipsis },
  1: { icon: OctagonAlert, color: "var(--priority-urgent)" },
  2: { icon: SignalHigh },
  3: { icon: SignalMedium },
  4: { icon: SignalLow },
};

export const PRIORITIES: readonly PriorityDefinition[] = PRIORITY_LEVELS.map(
  (entry) => ({
    ...entry,
    ...PRIORITY_VISUALS[entry.value],
  }),
);

const NO_PRIORITY = PRIORITIES[0] as PriorityDefinition;

export function priorityDefinition(value: number): PriorityDefinition {
  return PRIORITIES.find((entry) => entry.value === value) ?? NO_PRIORITY;
}
