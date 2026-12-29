"use client";

import { ArrowUp, Square } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import { Textarea } from "@/components/shadcn-ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/shadcn-ui/tooltip";
import { AiModeSelect } from "@/features/agent/components/ai-mode-select";
import { VoiceMicButton } from "@/features/agent/components/voice-mic-button";
import type { AiExecutionMode } from "@/features/agent/schemas";

export function AiComposer({
  input,
  onInputChange,
  onVoiceTranscript,
  onSubmit,
  onStop,
  isStreaming,
  mode,
  onModeChange,
  isFreePlan,
  allowVoice,
  planLabel,
  quotaTooltip,
}: {
  input: string;
  onInputChange: (value: string) => void;
  onVoiceTranscript: (transcript: string) => void;
  onSubmit: () => void;
  onStop: () => void;
  isStreaming: boolean;
  mode: AiExecutionMode;
  onModeChange: (next: AiExecutionMode) => void;
  isFreePlan: boolean;
  allowVoice: boolean;
  planLabel: string;
  quotaTooltip: string;
}) {
  return (
    <div className="shrink-0 px-3 pt-2 pb-3">
      <div className="rounded-xl border bg-card px-2.5 pt-2 pb-1.5 shadow-xs transition-colors focus-within:border-ring">
        <Textarea
          rows={2}
          value={input}
          placeholder={
            isStreaming
              ? "Thinking…"
              : "Ask anything… (try 'open projects' or 'list my issues')"
          }
          onChange={(event) => onInputChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              onSubmit();
            }
          }}
          className="max-h-36 min-h-11 resize-none scrollbar-thin overflow-y-auto border-0 bg-transparent px-1 py-0.5 text-xs shadow-none focus-visible:ring-0 dark:bg-transparent dark:focus-visible:ring-0"
        />
        <div className="mt-1 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1">
            <AiModeSelect
              value={mode}
              onChange={onModeChange}
              isFreePlan={isFreePlan}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    className="h-6 px-1.5 text-10 text-muted-foreground tabular-nums hover:text-foreground"
                  />
                }
              >
                {planLabel}
              </TooltipTrigger>
              <TooltipContent side="top">{quotaTooltip}</TooltipContent>
            </Tooltip>
            {allowVoice ? (
              <VoiceMicButton
                disabled={isStreaming}
                onTranscript={onVoiceTranscript}
              />
            ) : null}
            {isStreaming ? (
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                aria-label="Stop generating"
                onClick={onStop}
                className="rounded-full"
              >
                <Square className="size-2.5 fill-current" aria-hidden />
              </Button>
            ) : (
              <Button
                type="button"
                size="icon-xs"
                aria-label="Send message"
                disabled={input.trim().length === 0}
                onClick={onSubmit}
                className="rounded-full"
              >
                <ArrowUp className="size-3.5" aria-hidden />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
