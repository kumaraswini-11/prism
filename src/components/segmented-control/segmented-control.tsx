"use client";

import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// Segmented control — mutually exclusive view/mode switching (List/Board,
// Day/Week/Month). Radio-group semantics per the documented ecosystem
// pattern: one segment always selected, Tab lands on the group, arrow keys
// move between segments, Home/End jump — all provided by the base-ui Radio
// primitives underneath.
//
// The control is fully controlled: consumers own the value and decide what
// a selection means (URL state, local state, a router navigation). Items
// compose with icons or plain labels; the sliding-pill animation is a
// deliberate omission until motion earns its dependency.

export function SegmentedControl<Value extends string>({
  value,
  onValueChange,
  "aria-label": ariaLabel,
  className,
  children,
}: {
  value: Value;
  onValueChange: (value: Value) => void;
  "aria-label": string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <RadioGroup
      data-slot="segmented-control"
      value={value}
      onValueChange={(next) => onValueChange(next as Value)}
      aria-label={ariaLabel}
      className={cn(
        "flex w-fit items-center gap-0.5 rounded-md border p-0.5",
        className,
      )}
    >
      {children}
    </RadioGroup>
  );
}

export function SegmentedControlItem<Value extends string>({
  value,
  className,
  children,
}: {
  value: Value;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Radio.Root
      data-slot="segmented-control-item"
      value={value}
      className={cn(
        "flex cursor-pointer items-center gap-1.5 rounded-sm px-2 py-1 text-xs text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-checked:bg-accent data-checked:font-medium data-checked:text-foreground",
        className,
      )}
    >
      {children}
    </Radio.Root>
  );
}
