"use client";

import {
  ChevronRight,
  CircleUserRound,
  FolderKanban,
  Home,
  MoreHorizontal,
  Settings,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn-ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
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
} from "@/components/shadcn-ui/sidebar";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";
import { NEW_ISSUE_EVENT } from "@/features/workspace/shortcuts";

export type SidebarTeam = { id: string; name: string; key: string };

// Navigation is a client component for active-state highlighting and the
// team overflow menus. Daily-work destinations stay primary; administration
// is deliberately demoted to one bottom-level Settings destination.
export function SidebarNav({
  workspaceSlug,
  teams,
  canCreateTeam,
}: {
  workspaceSlug: string;
  teams: SidebarTeam[];
  canCreateTeam: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  // Controlled collapsibles per base-ui's rule: untoggled teams follow the
  // route (the active one stays expanded), an explicit toggle wins over
  // navigation. defaultOpen was the bug — it is read once at mount, so the
  // prop changing on navigation is meaningless and base-ui rightly warns.
  const [teamOpen, setTeamOpen] = useState<Record<string, boolean>>({});

  const items = [
    { title: "Home", href: `/${workspaceSlug}`, icon: Home, exact: true },
    {
      title: "My Work",
      href: `/${workspaceSlug}/my-work`,
      icon: CircleUserRound,
      exact: false,
    },
  ];
  const settingsHref = `/${workspaceSlug}/settings` as import("next").Route;

  return (
    <>
      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            {items.map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
              return (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    render={<Link href={item.href as import("next").Route} />}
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

      <SidebarGroup>
        <SidebarGroupLabel>Teams</SidebarGroupLabel>
        {canCreateTeam ? (
          <CreateTeamDialog
            workspaceSlug={workspaceSlug}
            trigger={
              <SidebarGroupAction aria-label="Create team">
                <span aria-hidden className="text-base leading-none">
                  +
                </span>
              </SidebarGroupAction>
            }
          />
        ) : null}
        <SidebarGroupContent>
          <SidebarMenu>
            {teams.map((team) => {
              const issuesHref =
                `/${workspaceSlug}/teams/${team.key}/issues` as import("next").Route;
              const cyclesHref =
                `/${workspaceSlug}/teams/${team.key}/cycles` as import("next").Route;
              const teamSettingsHref =
                `/${workspaceSlug}/settings/teams/${team.key}` as import("next").Route;
              const active = pathname.startsWith(
                `/${workspaceSlug}/teams/${team.key}`,
              );
              return (
                <Collapsible
                  key={team.id}
                  open={teamOpen[team.id] ?? active}
                  onOpenChange={(open) =>
                    setTeamOpen((prev) => ({ ...prev, [team.id]: open }))
                  }
                  className="group/team"
                >
                  <SidebarMenuItem>
                    <CollapsibleTrigger
                      render={<SidebarMenuButton tooltip={team.name} />}
                    >
                      <ChevronRight
                        aria-hidden
                        className="transition-transform duration-200 group-data-panel-open/team:rotate-90"
                      />
                      <span className="truncate">{team.name}</span>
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
                        <DropdownMenuItem
                          onClick={() => router.push(teamSettingsHref)}
                        >
                          Team settings
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <CollapsibleContent>
                      <SidebarMenuSub>
                        <SidebarMenuSubItem>
                          <SidebarMenuSubButton
                            render={<Link href={issuesHref} />}
                            isActive={pathname === issuesHref}
                          >
                            Issues
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                        <SidebarMenuSubItem>
                          <SidebarMenuSubButton
                            render={<Link href={cyclesHref} />}
                            isActive={pathname === cyclesHref}
                          >
                            Cycles
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      </SidebarMenuSub>
                    </CollapsibleContent>
                  </SidebarMenuItem>
                </Collapsible>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>

      <SidebarGroup>
        <SidebarGroupContent>
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                render={
                  <Link
                    href={`/${workspaceSlug}/projects` as import("next").Route}
                  />
                }
                isActive={pathname.startsWith(`/${workspaceSlug}/projects`)}
                tooltip="Projects"
              >
                <FolderKanban aria-hidden />
                <span>Projects</span>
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
