"use client";

import { Sparkles } from "lucide-react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/shadcn-ui/sheet";
import { AiCopilotDrawer } from "@/features/agent/components/ai-copilot-drawer";
import { useAiWorkspace } from "@/features/agent/components/ai-workspace-context";
import { useIsMobile } from "@/hooks/use-mobile";

export function AiCopilotTrigger() {
  const { open, toggle } = useAiWorkspace();
  return (
    <Button
      type="button"
      variant={open ? "secondary" : "outline"}
      size="sm"
      aria-expanded={open}
      aria-label="Toggle Prism AI Copilot"
      onClick={toggle}
      className="h-8 gap-1.5 px-2.5 text-xs"
    >
      <Sparkles className="size-3.5 text-primary" aria-hidden />
      <span className="hidden sm:inline">AI</span>
    </Button>
  );
}

// Docked right-side flex sibling on desktop (keeps board bright & interactive)
// and a slide-over Sheet on mobile viewports.
export function AiCopilotPanel() {
  const { open, setOpen } = useAiWorkspace();
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="right"
          showCloseButton={false}
          className="w-full max-w-sm p-0"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>Prism AI Copilot</SheetTitle>
            <SheetDescription>
              Ask questions, navigate live, and review proposed workspace
              actions.
            </SheetDescription>
          </SheetHeader>
          <AiCopilotDrawer onClose={() => setOpen(false)} />
        </SheetContent>
      </Sheet>
    );
  }

  if (!open) {
    return null;
  }

  return (
    <div className="hidden w-80 shrink-0 border-l bg-background md:flex md:flex-col xl:w-96">
      <AiCopilotDrawer onClose={() => setOpen(false)} />
    </div>
  );
}
