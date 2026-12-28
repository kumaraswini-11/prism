"use client";

import {
  CheckCircle2,
  ChevronDown,
  CircleDot,
  Clock,
  Loader2,
  Mic,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";

import { CopyButton } from "@/components/copy-button";
import { Badge } from "@/components/shadcn-ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn-ui/collapsible";
import {
  AiDisambiguationCard,
  AiProposalCard,
} from "@/features/agent/components/ai-proposal-card";
import type { AiMessage, AiStep } from "@/features/agent/schemas";
import { cn } from "@/lib/utils";

function StepIcon({ status }: { status: AiStep["status"] }) {
  switch (status) {
    case "done":
      return (
        <CheckCircle2 className="size-3 shrink-0 text-primary" aria-hidden />
      );
    case "running":
      return (
        <Loader2
          className="size-3 shrink-0 animate-spin text-muted-foreground"
          aria-hidden
        />
      );
    case "waiting":
      return (
        <Clock className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      );
    default:
      return (
        <CircleDot
          className="size-3 shrink-0 text-muted-foreground"
          aria-hidden
        />
      );
  }
}

function ReasoningSteps({ steps }: { steps: AiStep[] }) {
  const hasWaiting = steps.some((step) => step.status === "waiting");
  const [open, setOpen] = useState(hasWaiting);

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-11 text-muted-foreground transition-colors hover:text-foreground">
        <ChevronDown
          className={cn("size-3 transition-transform", !open && "-rotate-90")}
          aria-hidden
        />
        <span>
          {hasWaiting
            ? "Paused · awaiting review"
            : `${steps.length} steps completed`}
        </span>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-1.5 space-y-1 border-l pl-2.5">
        {steps.map((step) => (
          <div
            key={step.id}
            className="flex items-center gap-1.5 text-11 text-muted-foreground"
          >
            <StepIcon status={step.status} />
            <span>{step.label}</span>
          </div>
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function AiMessageList({
  messages,
  onApproveProposal,
  onRejectProposal,
  onUndoProposal,
  onSelectDisambiguation,
}: {
  messages: AiMessage[];
  onApproveProposal: (proposalId: string) => void;
  onRejectProposal: (proposalId: string) => void;
  onUndoProposal: (proposalId: string) => void;
  onSelectDisambiguation: (messageId: string, optionId: string) => void;
}) {
  return (
    <div className="space-y-4">
      {messages.map((message) =>
        message.role === "user" ? (
          <div
            key={message.id}
            className="group/msg flex flex-col items-end gap-1"
          >
            <div className="max-w-64 rounded-2xl rounded-br-sm bg-muted px-3 py-2 text-xs leading-relaxed text-foreground">
              {message.viaVoice ? (
                <Mic
                  className="mr-1 inline size-3 align-text-top text-muted-foreground"
                  aria-label="Voice command"
                />
              ) : null}
              {message.content}
            </div>
            {message.content ? (
              <div className="flex items-center gap-1">
                <CopyButton
                  text={message.content}
                  className="opacity-0 transition-opacity group-focus-within/msg:opacity-100 group-hover/msg:opacity-100"
                />
                {message.createdAt ? (
                  <span className="text-10 text-muted-foreground">
                    {message.createdAt}
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : (
          <div key={message.id} className="group/msg space-y-2">
            {message.steps && message.steps.length > 0 ? (
              <ReasoningSteps steps={message.steps} />
            ) : null}
            <p className="text-xs leading-relaxed text-foreground">
              {message.content}
            </p>
            {message.citations && message.citations.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1">
                {message.citations.map((citation) => (
                  <Badge
                    key={citation.id}
                    variant="outline"
                    render={<Link href={citation.href as Route} />}
                    className="rounded-md bg-muted/40 px-1.5 py-0 text-10 tabular-nums hover:bg-muted"
                  >
                    {citation.label}
                  </Badge>
                ))}
              </div>
            ) : null}
            {message.proposal ? (
              <AiProposalCard
                proposal={message.proposal}
                onApprove={onApproveProposal}
                onReject={onRejectProposal}
                onUndo={onUndoProposal}
              />
            ) : null}
            {message.disambiguation ? (
              <AiDisambiguationCard
                disambiguation={message.disambiguation}
                onSelect={(optionId) =>
                  onSelectDisambiguation(message.id, optionId)
                }
              />
            ) : null}
            {message.content || message.createdAt ? (
              <div className="flex items-center gap-1">
                {message.createdAt ? (
                  <span className="text-10 text-muted-foreground">
                    {message.createdAt}
                  </span>
                ) : null}
                {message.content ? (
                  <CopyButton
                    text={message.content}
                    className="opacity-0 transition-opacity group-focus-within/msg:opacity-100 group-hover/msg:opacity-100"
                  />
                ) : null}
              </div>
            ) : null}
          </div>
        ),
      )}
    </div>
  );
}
