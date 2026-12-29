"use client";

import { AlertCircle, RotateCcw } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import { Card, CardContent } from "@/components/shadcn-ui/card";
import { cn } from "@/lib/utils";

// Shared inline recovery notice for both failed streams and empty tool turns.
export function AiRetryNotice({
  message,
  tone = "error",
  onRetry,
}: {
  message: string;
  tone?: "error" | "muted";
  onRetry: () => void;
}) {
  const isError = tone === "error";
  return (
    <Card size="sm" className={cn("mt-3", isError && "ring-destructive/40")}>
      <CardContent className="space-y-2">
        <div
          className={cn(
            "flex items-start gap-2 text-xs",
            isError ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {isError ? (
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          ) : null}
          <span className="leading-relaxed">{message}</span>
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="outline" size="xs" onClick={onRetry}>
            <RotateCcw className="size-3" aria-hidden />
            Retry
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
