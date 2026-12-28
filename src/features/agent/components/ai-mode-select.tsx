"use client";

import { ShieldCheck, Zap } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import type { AiExecutionMode } from "@/features/agent/schemas";

const MODE_SHORT_LABELS: Record<AiExecutionMode, string> = {
  ask: "Ask",
  auto_safe: "Auto",
};

export function AiModeSelect({
  value,
  onChange,
  isFreePlan = false,
}: {
  value: AiExecutionMode;
  onChange: (next: AiExecutionMode) => void;
  isFreePlan?: boolean;
}) {
  const TriggerIcon = value === "auto_safe" ? Zap : ShieldCheck;

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (next === "ask" || next === "auto_safe") {
          onChange(next);
        }
      }}
    >
      <SelectTrigger
        aria-label="Execution mode"
        size="sm"
        className="h-6 gap-1 border-0 bg-transparent px-1.5 text-11 text-muted-foreground shadow-none hover:bg-muted hover:text-foreground dark:bg-transparent dark:hover:bg-muted"
      >
        <SelectValue>
          <span className="flex items-center gap-1">
            <TriggerIcon className="size-3 shrink-0" aria-hidden />
            <span>{MODE_SHORT_LABELS[value]}</span>
          </span>
        </SelectValue>
      </SelectTrigger>
      <SelectContent align="start" side="top">
        <SelectItem value="ask">
          <span className="flex items-center gap-2">
            <ShieldCheck
              className="size-3.5 text-muted-foreground"
              aria-hidden
            />
            <span>Ask for review</span>
          </span>
        </SelectItem>
        <SelectItem value="auto_safe" disabled={isFreePlan}>
          <span className="flex items-center gap-2">
            <Zap className="size-3.5 text-muted-foreground" aria-hidden />
            <span>Auto (safe){isFreePlan ? " · Pro" : ""}</span>
          </span>
        </SelectItem>
      </SelectContent>
    </Select>
  );
}
