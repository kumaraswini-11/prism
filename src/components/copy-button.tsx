"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import { toast } from "@/components/shadcn-ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/shadcn-ui/tooltip";
import { cn } from "@/lib/utils";

// Shared clipboard copy control. Reuses shadcn Button + Tooltip so every
// surface gets consistent keyboard focus, feedback, and error handling.
export function CopyButton({
  text,
  label = "Copy message",
  className,
}: {
  text: string;
  label?: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.add({
        title: "Could not copy",
        description: "Clipboard permission was denied.",
        type: "error",
      });
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label={copied ? "Copied" : label}
            onClick={handleCopy}
            className={cn(
              "size-5 text-muted-foreground hover:text-foreground",
              className,
            )}
          />
        }
      >
        {copied ? (
          <Check className="size-3 text-primary" aria-hidden />
        ) : (
          <Copy className="size-3" aria-hidden />
        )}
      </TooltipTrigger>
      <TooltipContent side="top">{copied ? "Copied" : label}</TooltipContent>
    </Tooltip>
  );
}
