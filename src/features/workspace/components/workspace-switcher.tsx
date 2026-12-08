"use client";

import { Check, ChevronsUpDown, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import { organization } from "@/lib/auth-client";
import { getInitials } from "@/lib/utils";

type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
};

// Lives in the sidebar header — the Slack/Notion/Linear pattern where
// workspace identity and switching anchor the shell. Switching does two
// things: navigate to the workspace's URL — the URL is the workspace
// context in this architecture — and persist the choice as the active
// organization so `/` dispatches correctly next time.
export function WorkspaceSwitcher({
  workspaces,
  currentSlug,
}: {
  workspaces: WorkspaceSummary[];
  currentSlug: string;
}) {
  const router = useRouter();
  const current = workspaces.find((w) => w.slug === currentSlug);

  function switchTo(slug: string) {
    if (slug === currentSlug) {
      return;
    }
    const target = workspaces.find((w) => w.slug === slug);
    if (target) {
      // Not awaited: navigation is what the user perceives — persistence
      // catches up in the background. Nothing in the interior reads
      // activeOrg; only the root dispatcher does, on the next visit to `/`.
      void organization.setActive({ organizationId: target.id });
    }
    router.push(`/${slug}` as Parameters<typeof router.push>[0]);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-hidden group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Switch workspace"
      >
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted text-10 font-semibold uppercase group-data-[collapsible=icon]:size-7">
          {getInitials(current?.name ?? "?")}
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-semibold group-data-[collapsible=icon]:hidden">
          {current?.name ?? "Select workspace"}
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
        align="start"
        sideOffset={8}
        className="w-64"
      >
        {workspaces.map((workspace) => (
          <DropdownMenuItem
            key={workspace.id}
            onClick={() => switchTo(workspace.slug)}
          >
            <span className="flex size-5 shrink-0 items-center justify-center rounded border bg-muted text-10 font-semibold uppercase">
              {getInitials(workspace.name)}
            </span>
            <span className="min-w-0 flex-1 truncate">{workspace.name}</span>
            {workspace.slug === currentSlug ? (
              <Check className="size-4 shrink-0" aria-hidden />
            ) : null}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem
          render={<Link href="/onboarding" />}
          className="text-muted-foreground"
        >
          <Plus className="size-4" aria-hidden />
          New workspace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
