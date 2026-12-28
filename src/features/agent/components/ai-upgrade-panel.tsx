"use client";

import { Check, Sparkles } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import { Card, CardContent } from "@/components/shadcn-ui/card";

const PRO_HIGHLIGHTS = [
  "1,000 pooled AI commands per workspace / month",
  "Auto (safe) mode with instant Undo",
  "Voice commands & live UI co-pilot actions",
  "Hybrid RAG search, duplicates & citations",
  "Inngest background triage & risk digests",
] as const;

export function AiUpgradePanel({
  canManageBilling = true,
  onPreviewPro,
}: {
  canManageBilling?: boolean;
  onPreviewPro?: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-5">
      <div className="flex size-10 items-center justify-center rounded-xl border bg-muted">
        <Sparkles className="size-5 text-primary" aria-hidden />
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-foreground">
          Free AI allowance reached
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          This workspace used all 25 Free AI commands for this month. Resets on
          the 1st UTC, or upgrade to Pro to unlock the full agentic copilot.
        </p>
      </div>
      <Card size="sm">
        <CardContent>
          <ul className="space-y-2">
            {PRO_HIGHLIGHTS.map((item) => (
              <li
                key={item}
                className="flex items-start gap-2 text-xs text-foreground"
              >
                <Check
                  className="mt-0.5 size-3.5 shrink-0 text-primary"
                  aria-hidden
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      {canManageBilling ? (
        <div className="flex flex-col gap-2">
          {onPreviewPro ? (
            <Button type="button" size="sm" onClick={onPreviewPro}>
              Upgrade to Pro
            </Button>
          ) : (
            <Button type="button" size="sm" disabled>
              Upgrade to Pro (coming soon)
            </Button>
          )}
          <p className="text-center text-11 text-muted-foreground">
            Online checkout connects in Billing Phase B2.
          </p>
        </div>
      ) : (
        <p className="rounded-md bg-muted/60 px-3 py-2 text-center text-xs text-muted-foreground">
          Ask a workspace owner or admin to upgrade to Pro.
        </p>
      )}
    </div>
  );
}
