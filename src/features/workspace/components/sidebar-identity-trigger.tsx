"use client";

import { ChevronsUpDown } from "lucide-react";
import type { ReactNode } from "react";

import { DropdownMenuTrigger } from "@/components/shadcn-ui/dropdown-menu";
import { useSidebar } from "@/components/shadcn-ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/shadcn-ui/tooltip";
import { useIsHydrated } from "@/hooks/use-is-hydrated";
import { useIsMobile } from "@/hooks/use-mobile";

// The one identity-row trigger for the sidebar shell — workspace switcher at
// the top, user menu at the bottom. Both rows are the same species: a menu
// trigger carrying a fixed-size identity visual, text that exists only in
// expanded mode, and the chevron affordance. The geometry is the load-bearing
// part: the 32px centering slot exists in BOTH modes, so the identity visual
// never moves when the rail toggles (verified frame-accurately — zero
// horizontal motion across the transition), and in icon mode the trigger
// snaps to a fixed 32px square so nothing centers inside a moving reference
// frame. Collapse is a pure width reduction, never a re-layout.
//
// The collapsed rail shows a tooltip with the entity's name — the trigger is
// glyph-only there — mirroring what SidebarMenuButton does for every other
// row. TooltipTrigger composes through the menu trigger's render prop, the
// same chain the collapsed team tiles already use in this codebase.
export function SidebarIdentityTrigger({
  label,
  tooltip,
  visual,
  children,
}: {
  /** Accessible name of the action — what the menu does */
  label: string;
  /** Collapsed-rail tooltip — which entity this is */
  tooltip: string;
  /** The identity element — workspace token or user avatar, 24px */
  visual: ReactNode;
  /** Text region content — hidden in the rail, truncation-ready */
  children: ReactNode;
}) {
  const { state, defaultState } = useSidebar();
  const isHydrated = useIsHydrated();
  const isMobile = useIsMobile();
  const renderState = isHydrated ? state : defaultState;
  return (
    <Tooltip>
      <DropdownMenuTrigger
        render={<TooltipTrigger />}
        className="flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left outline-hidden group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={label}
      >
        <span className="flex w-8 shrink-0 items-center justify-center">
          {visual}
        </span>
        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
          {children}
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <TooltipContent
        side="right"
        align="center"
        hidden={renderState !== "collapsed" || isMobile}
      >
        {tooltip}
      </TooltipContent>
    </Tooltip>
  );
}
