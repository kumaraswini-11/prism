"use client";

import { Check, ChevronsUpDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn-ui/popover";
import { organization } from "@/lib/auth-client";

type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
};

// Switching does two things: navigate to the workspace's URL — the URL is
// the workspace context in this architecture — and persist the choice as
// the active organization so `/` dispatches correctly next time.
export function WorkspaceSwitcher({
  workspaces,
  currentSlug,
}: {
  workspaces: WorkspaceSummary[];
  currentSlug: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const current = workspaces.find((w) => w.slug === currentSlug);

  async function switchTo(slug: string) {
    setOpen(false);
    if (slug === currentSlug) {
      return;
    }
    const target = workspaces.find((w) => w.slug === slug);
    if (target) {
      await organization.setActive({ organizationId: target.id });
    }
    router.push(`/${slug}` as Parameters<typeof router.push>[0]);
    router.refresh();
  }

  if (workspaces.length === 0) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            variant="outline"
            aria-label="Switch workspace"
            aria-expanded={open}
          />
        }
      >
        <span className="max-w-40 truncate">
          {current?.name ?? "Select workspace"}
        </span>
        <ChevronsUpDown className="text-muted-foreground" aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1">
        <ul className="flex flex-col">
          {workspaces.map((workspace) => (
            <li key={workspace.id}>
              <button
                type="button"
                onClick={() => switchTo(workspace.slug)}
                className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent hover:text-accent-foreground"
              >
                <span className="truncate">{workspace.name}</span>
                {workspace.slug === currentSlug ? (
                  <Check className="size-4 shrink-0" aria-hidden />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
