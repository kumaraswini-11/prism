"use client";

import {
  AlertTriangle,
  ArrowRight,
  Check,
  RotateCcw,
  ShieldCheck,
  X,
} from "lucide-react";

import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import { Card, CardContent } from "@/components/shadcn-ui/card";
import type { AiDisambiguation, AiProposal } from "@/features/agent/schemas";
import { cn } from "@/lib/utils";

const TIER_LABEL: Record<AiProposal["tier"], string> = {
  read: "Read",
  write_safe: "Reversible",
  write_confirm: "Confirm",
  write_destructive: "Destructive",
};

export function AiProposalCard({
  proposal,
  onApprove,
  onReject,
  onUndo,
}: {
  proposal: AiProposal;
  onApprove: (proposalId: string) => void;
  onReject: (proposalId: string) => void;
  onUndo: (proposalId: string) => void;
}) {
  const isDestructive = proposal.tier === "write_destructive";

  return (
    <Card
      size="sm"
      className={cn("text-xs", isDestructive && "ring-destructive/40")}
    >
      <CardContent>
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5 font-medium text-foreground">
            {isDestructive ? (
              <AlertTriangle
                className="size-3.5 shrink-0 text-destructive"
                aria-hidden
              />
            ) : (
              <ShieldCheck
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-hidden
              />
            )}
            <span className="truncate">{proposal.title}</span>
          </div>
          <Badge
            variant={isDestructive ? "destructive" : "secondary"}
            className="shrink-0 px-1.5 py-0 text-10"
          >
            {TIER_LABEL[proposal.tier]}
          </Badge>
        </div>
        <p className="mt-1 text-11 text-muted-foreground">{proposal.summary}</p>
        {proposal.changes.length > 0 ? (
          <ul className="mt-2 space-y-1 rounded-md bg-muted/50 px-2.5 py-1.5">
            {proposal.changes.map((change) => (
              <li
                key={`${change.field}-${change.to}`}
                className="flex items-center gap-1.5 text-11"
              >
                <span className="text-muted-foreground">{change.field}:</span>
                {change.from ? (
                  <>
                    <span className="text-muted-foreground line-through">
                      {change.from}
                    </span>
                    <ArrowRight
                      className="size-3 shrink-0 text-muted-foreground"
                      aria-hidden
                    />
                  </>
                ) : null}
                <span className="font-medium text-foreground">{change.to}</span>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="mt-2.5 flex items-center justify-end gap-1.5">
          {proposal.status === "pending" ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                onClick={() => onReject(proposal.id)}
              >
                <X className="size-3" aria-hidden />
                Reject
              </Button>
              <Button
                type="button"
                variant={isDestructive ? "destructive" : "default"}
                size="xs"
                onClick={() => onApprove(proposal.id)}
              >
                <Check className="size-3" aria-hidden />
                Approve
              </Button>
            </>
          ) : null}

          {proposal.status === "approved" ? (
            <div className="flex w-full items-center justify-between gap-2">
              <span className="flex items-center gap-1 text-11 font-medium text-foreground">
                <Check className="size-3 text-primary" aria-hidden />
                Applied
              </span>
              {proposal.undoAvailable ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => onUndo(proposal.id)}
                >
                  <RotateCcw className="size-3" aria-hidden />
                  Undo
                </Button>
              ) : null}
            </div>
          ) : null}

          {proposal.status === "rejected" ? (
            <span className="text-11 text-muted-foreground">Rejected</span>
          ) : null}

          {proposal.status === "undone" ? (
            <span className="text-11 text-muted-foreground">Reverted</span>
          ) : null}

          {proposal.status === "failed" ? (
            <span className="text-11 text-destructive">Failed</span>
          ) : null}

          {proposal.status === "expired" ? (
            <span className="text-11 text-muted-foreground">Expired</span>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export function AiDisambiguationCard({
  disambiguation,
  onSelect,
}: {
  disambiguation: AiDisambiguation;
  onSelect: (optionId: string) => void;
}) {
  return (
    <Card size="sm">
      <CardContent>
        <p className="text-xs font-medium text-foreground">
          {disambiguation.prompt}
        </p>
        <div className="mt-2 space-y-1.5">
          {disambiguation.options.map((option) => {
            const selected = disambiguation.selectedId === option.id;
            return (
              <Button
                key={option.id}
                type="button"
                variant="outline"
                disabled={Boolean(disambiguation.selectedId)}
                onClick={() => onSelect(option.id)}
                className={cn(
                  "h-auto w-full justify-between gap-2 px-2.5 py-2 text-left text-xs font-normal whitespace-normal",
                  selected && "border-primary bg-accent",
                )}
              >
                <span className="min-w-0">
                  <span className="mr-1.5 text-11 text-muted-foreground tabular-nums">
                    {option.key}
                  </span>
                  <span className="truncate font-medium text-foreground">
                    {option.title}
                  </span>
                  {option.subtitle ? (
                    <span className="block text-11 text-muted-foreground">
                      {option.subtitle}
                    </span>
                  ) : null}
                </span>
                <span className="shrink-0 text-11 font-medium text-primary">
                  {selected ? "Selected" : "Select"}
                </span>
              </Button>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
