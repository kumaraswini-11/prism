"use client";

import {
  ChevronRight,
  CircleUserRound,
  FolderKanban,
  Home,
  MoreHorizontal,
  Settings,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { EntityIcon } from "@/components/entity-icon";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn-ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarSeparator,
  useSidebar,
} from "@/components/shadcn-ui/sidebar";
import { CreateProjectDialog } from "@/features/project/components/create-project-dialog";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";
import { useIsHydrated } from "@/hooks/use-is-hydrated";
import { useIsMobile } from "@/hooks/use-mobile";
import { NEW_ISSUE_EVENT } from "@/lib/workspace-events";

export type SidebarTeam = {
  id: string;
  name: string;
  key: string;
  icon: string | null;
  color: string | null;
};

export type SidebarProject = {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
};

type TeamHrefSet = {
  issues: Route;
  cycles: Route;
  settings: Route;
};

function teamHrefs(workspaceSlug: string, teamKey: string): TeamHrefSet {
  return {
    issues: `/${workspaceSlug}/teams/${teamKey}/issues` as Route,
    cycles: `/${workspaceSlug}/teams/${teamKey}/cycles` as Route,
    settings: `/${workspaceSlug}/settings/teams/${teamKey}` as Route,
  };
}

// Collapsed-rail team representation: the glyph tile IS the row — identical
// chevrons would be indistinguishable, which is the exact problem the tiles
// exist to solve. Inline expansion is hidden in icon mode by design, so the
// click instead flies the team's destinations out beside the rail.
function CollapsedTeamItem({
  team,
  hrefs,
  active,
}: {
  team: SidebarTeam;
  hrefs: TeamHrefSet;
  active: boolean;
}) {
  const router = useRouter();
  return (
    <SidebarMenuItem>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<SidebarMenuButton tooltip={team.name} isActive={active} />}
        >
          <EntityIcon
            icon={team.icon}
            color={team.color}
            name={team.name}
            className="size-4 rounded"
          />
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{team.name}</DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => router.push(hrefs.issues)}>
            Issues
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(hrefs.cycles)}>
            Cycles
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() =>
              document.dispatchEvent(
                new CustomEvent(NEW_ISSUE_EVENT, {
                  detail: { teamId: team.id },
                }),
              )
            }
          >
            New issue
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(hrefs.settings)}>
            Team settings
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </SidebarMenuItem>
  );
}

// Expanded team row: chevron-driven inline collapsible with the team's
// primary destinations, plus the hover actions menu.
function ExpandedTeamItem({
  team,
  hrefs,
  active,
  open,
  onOpenChange,
}: {
  team: SidebarTeam;
  hrefs: TeamHrefSet;
  active: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} className="group/team">
      <SidebarMenuItem>
        <CollapsibleTrigger
          render={<SidebarMenuButton tooltip={team.name} isActive={active} />}
        >
          <EntityIcon
            icon={team.icon}
            color={team.color}
            name={team.name}
            className="size-4 rounded"
          />
          <span className="min-w-0 flex-1 truncate">{team.name}</span>
          <ChevronRight
            aria-hidden
            className="ml-auto shrink-0 text-muted-foreground transition-transform duration-200 group-data-panel-open/team:rotate-90"
          />
        </CollapsibleTrigger>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuAction
                showOnHover
                aria-label={`${team.name} actions`}
              >
                <MoreHorizontal aria-hidden />
              </SidebarMenuAction>
            }
          />
          <DropdownMenuContent side="right" align="start">
            <DropdownMenuItem
              onClick={() =>
                document.dispatchEvent(
                  new CustomEvent(NEW_ISSUE_EVENT, {
                    detail: { teamId: team.id },
                  }),
                )
              }
            >
              New issue
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => router.push(hrefs.settings)}>
              Team settings
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <CollapsibleContent>
          <SidebarMenuSub>
            <SidebarMenuSubItem>
              <SidebarMenuSubButton
                render={<Link href={hrefs.issues} />}
                isActive={pathname === hrefs.issues}
              >
                Issues
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
            <SidebarMenuSubItem>
              <SidebarMenuSubButton
                render={<Link href={hrefs.cycles} />}
                isActive={pathname === hrefs.cycles}
              >
                Cycles
              </SidebarMenuSubButton>
            </SidebarMenuSubItem>
          </SidebarMenuSub>
        </CollapsibleContent>
      </SidebarMenuItem>
    </Collapsible>
  );
}

// Navigation is a client component for active-state highlighting and the
// team overflow menus. Daily-work destinations stay primary; administration
// is deliberately demoted to one bottom-level Settings destination.
export function SidebarNav({
  workspaceSlug,
  teams,
  projects,
  hasMoreProjects,
  canCreateTeam,
  canCreateProject,
}: {
  workspaceSlug: string;
  teams: SidebarTeam[];
  projects: SidebarProject[];
  hasMoreProjects: boolean;
  canCreateTeam: boolean;
  canCreateProject: boolean;
}) {
  const pathname = usePathname();
  // Controlled collapsibles per base-ui's rule: untoggled teams follow the
  // route (the active one stays expanded), an explicit toggle wins over
  // navigation. defaultOpen was the bug — it is read once at mount, so the
  // prop changing on navigation is meaningless and base-ui rightly warns.
  const [teamOpen, setTeamOpen] = useState<Record<string, boolean>>({});
  const [projectDialogOpen, setProjectDialogOpen] = useState(false);
  const [teamDialogOpen, setTeamDialogOpen] = useState(false);
  // Icon-mode interaction branching applies to the desktop rail only — on
  // mobile the sidebar is a full-width drawer regardless of `state`, and
  // inline expansion remains the correct behavior there. Both hooks stay
  // hydration-safe even if shared SidebarProvider state flipped before this
  // streamed Suspense boundary finished hydrating.
  const { state, defaultState } = useSidebar();
  const isHydrated = useIsHydrated();
  const isMobile = useIsMobile();
  const renderState = isHydrated ? state : defaultState;
  const collapsed = renderState === "collapsed" && !isMobile;

  const items = [
    { title: "Home", href: `/${workspaceSlug}`, icon: Home, exact: true },
    {
      title: "My Work",
      href: `/${workspaceSlug}/my-work`,
      icon: CircleUserRound,
      exact: false,
    },
  ];
  const settingsHref = `/${workspaceSlug}/settings` as Route;
  const projectsHref = `/${workspaceSlug}/projects` as Route;

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {items.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link href={item.href as Route} />}
                    isActive={active}
                    tooltip={item.title}
                  >
                    <item.icon aria-hidden />
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {/* In expanded mode the group label carries the separation; in the
          collapsed rail the labels vanish, and without a hairline the colored
          team and project tiles blur into one indistinguishable column. */}
      <SidebarSeparator className="mx-auto my-1 hidden w-5 group-data-[collapsible=icon]:block" />

      <SidebarGroup>
        <SidebarGroupLabel>Teams</SidebarGroupLabel>
        {canCreateTeam ? (
          <>
            <SidebarGroupAction
              aria-label="Create team"
              onClick={() => setTeamDialogOpen(true)}
            >
              <span aria-hidden className="text-base leading-none">
                +
              </span>
            </SidebarGroupAction>
            <CreateTeamDialog
              workspaceSlug={workspaceSlug}
              open={teamDialogOpen}
              onOpenChange={setTeamDialogOpen}
            />
          </>
        ) : null}
        <SidebarGroupContent>
          <SidebarMenu>
            {teams.map((team) => {
              const hrefs = teamHrefs(workspaceSlug, team.key);
              const teamPrefix = `/${workspaceSlug}/teams/${team.key}`;
              const active =
                pathname === teamPrefix ||
                pathname.startsWith(`${teamPrefix}/`);
              return collapsed ? (
                <CollapsedTeamItem
                  key={team.id}
                  team={team}
                  hrefs={hrefs}
                  active={active}
                />
              ) : (
                <ExpandedTeamItem
                  key={team.id}
                  team={team}
                  hrefs={hrefs}
                  active={active}
                  open={teamOpen[team.id] ?? active}
                  onOpenChange={(open) =>
                    setTeamOpen((prev) => ({ ...prev, [team.id]: open }))
                  }
                />
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <SidebarSeparator className="mx-auto my-1 hidden w-5 group-data-[collapsible=icon]:block" />

      {/* Projects are workspace-level (cross-team), so they form their own
          flat section rather than nesting under teams. Rows are tile-first,
          so the collapsed rail degrades to scannable glyphs with no extra
          branching; the "All projects" tail is always present — it is the
          index navigation in the zero-project case and the overflow escape
          when rows truncate. */}
      <SidebarGroup>
        <SidebarGroupLabel>Projects</SidebarGroupLabel>
        {canCreateProject ? (
          <>
            <SidebarGroupAction
              aria-label="Create project"
              onClick={() => setProjectDialogOpen(true)}
            >
              <span aria-hidden className="text-base leading-none">
                +
              </span>
            </SidebarGroupAction>
            <CreateProjectDialog
              workspaceSlug={workspaceSlug}
              open={projectDialogOpen}
              onOpenChange={setProjectDialogOpen}
            />
          </>
        ) : null}
        <SidebarGroupContent>
          <SidebarMenu>
            {projects.map((p) => {
              const href = `/${workspaceSlug}/projects/${p.id}` as Route;
              return (
                <SidebarMenuItem key={p.id}>
                  <SidebarMenuButton
                    render={<Link href={href} />}
                    isActive={pathname.startsWith(href)}
                    tooltip={p.name}
                  >
                    <EntityIcon
                      icon={p.icon}
                      color={p.color}
                      name={p.name}
                      className="size-4 rounded"
                    />
                    <span className="truncate">{p.name}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href={projectsHref} />}
                isActive={pathname === projectsHref}
                tooltip="All projects"
                className="text-muted-foreground"
              >
                <FolderKanban aria-hidden />
                <span>
                  {hasMoreProjects ? "View all projects" : "All projects"}
                </span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      {/* Settings are visible to every workspace member because some
          member-level work organization lives there (notably labels). Every
          mutating control inside remains permission-gated; navigation
          visibility is not the security boundary. */}
      <SidebarGroup className="mt-auto">
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={<Link href={settingsHref} />}
                isActive={pathname.startsWith(`/${workspaceSlug}/settings`)}
                tooltip="Workspace settings"
              >
                <Settings aria-hidden />
                <span>Workspace settings</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  );
}
