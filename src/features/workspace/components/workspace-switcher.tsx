"use client";

import { Check, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/shadcn-ui/dropdown-menu";
import { SidebarIdentityTrigger } from "@/features/workspace/components/sidebar-identity-trigger";
import { useIsMobile } from "@/hooks/use-mobile";
import { organization } from "@/lib/auth-client";
import { cn, getInitials } from "@/lib/utils";

type WorkspaceSummary = {
  id: string;
  name: string;
  slug: string;
};

// The workspace identity token — square initials tile, distinct from round
// user avatars by deliberate shape language (Slack/Linear convention:
// workspaces are tiles, people are circles). One composition, sized per
// context through className; the font inherits with the tile size.
function WorkspaceToken({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex shrink-0 items-center justify-center rounded border bg-muted text-10 font-semibold uppercase",
        className,
      )}
    >
      {getInitials(name)}
    </span>
  );
}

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
  const isMobile = useIsMobile();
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
      <SidebarIdentityTrigger
        label="Switch workspace"
        tooltip={current?.name ?? "Select workspace"}
        visual={
          <WorkspaceToken
            name={current?.name ?? "?"}
            className="size-6 rounded-md"
          />
        }
      >
        <span className="block truncate text-sm font-semibold">
          {current?.name ?? "Select workspace"}
        </span>
      </SidebarIdentityTrigger>
      <DropdownMenuContent
        side={isMobile ? "bottom" : "right"}
        align="start"
        sideOffset={8}
        className="w-64"
      >
        {workspaces.map((workspace) => (
          <DropdownMenuItem
            key={workspace.id}
            onClick={() => switchTo(workspace.slug)}
          >
            <WorkspaceToken name={workspace.name} className="size-5" />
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
