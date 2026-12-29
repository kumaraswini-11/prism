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
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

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

function ReasoningBlock({
  reasoning,
  isStreaming,
}: {
  reasoning: string;
  isStreaming?: boolean;
}) {
  const [open, setOpen] = useState(Boolean(isStreaming));

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-11 text-muted-foreground transition-colors hover:text-foreground">
        <ChevronDown
          className={cn("size-3 transition-transform", !open && "-rotate-90")}
          aria-hidden
        />
        <span>{isStreaming ? "Thinking…" : "Thought process"}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-1.5 space-y-1.5 border-l pl-2.5 text-11 leading-relaxed text-muted-foreground">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            p: ({ children }) => <p className="leading-relaxed">{children}</p>,
            strong: ({ children }) => (
              <strong className="font-medium text-foreground/90">
                {children}
              </strong>
            ),
          }}
        >
          {reasoning}
        </ReactMarkdown>
      </CollapsibleContent>
    </Collapsible>
  );
}

function ReasoningSteps({ steps }: { steps: AiStep[] }) {
  const hasWaiting = steps.some((step) => step.status === "waiting");
  const activeStep = steps.find((step) => step.status === "running");
  const [open, setOpen] = useState(hasWaiting || Boolean(activeStep));

  const headerLabel = activeStep
    ? activeStep.label
    : hasWaiting
      ? "Paused · awaiting review"
      : steps.length === 1
        ? "1 step completed"
        : `${steps.length} steps completed`;

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-11 text-muted-foreground transition-colors hover:text-foreground">
        <ChevronDown
          className={cn("size-3 transition-transform", !open && "-rotate-90")}
          aria-hidden
        />
        <span>{headerLabel}</span>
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

function AssistantMarkdown({ content }: { content: string }) {
  return (
    <div className="space-y-1.5 text-xs leading-relaxed text-foreground">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h3 className="pt-1 text-xs font-semibold text-foreground">
              {children}
            </h3>
          ),
          h2: ({ children }) => (
            <h4 className="pt-1 text-xs font-semibold text-foreground">
              {children}
            </h4>
          ),
          h3: ({ children }) => (
            <h5 className="pt-1 text-xs font-semibold text-foreground">
              {children}
            </h5>
          ),
          p: ({ children }) => <p className="leading-relaxed">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">
              {children}
            </strong>
          ),
          ul: ({ children }) => (
            <ul className="list-disc space-y-1 pl-4">{children}</ul>
          ),
          ol: ({ children }) => (
            <ol className="list-decimal space-y-1 pl-4">{children}</ol>
          ),
          li: ({ children }) => <li className="pl-0.5">{children}</li>,
          code: ({ children }) => (
            <code className="rounded bg-muted px-1 py-0.5 font-mono text-11 text-foreground">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="scrollbar-thin overflow-x-auto rounded-md border bg-muted/60 p-2.5 font-mono text-11 leading-relaxed [&_code]:rounded-none [&_code]:bg-transparent [&_code]:p-0">
              {children}
            </pre>
          ),
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary underline underline-offset-2"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="scrollbar-thin overflow-x-auto">
              <table className="w-full border-collapse text-left text-11">
                {children}
              </table>
            </div>
          ),
          th: ({ children }) => (
            <th className="border-b px-2 py-1 font-medium text-muted-foreground">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b px-2 py-1">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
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
            {message.reasoning ? (
              <ReasoningBlock
                reasoning={message.reasoning}
                isStreaming={message.isReasoningStreaming}
              />
            ) : null}
            {message.steps && message.steps.length > 0 ? (
              <ReasoningSteps steps={message.steps} />
            ) : null}
            {message.content ? (
              <AssistantMarkdown content={message.content} />
            ) : null}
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
