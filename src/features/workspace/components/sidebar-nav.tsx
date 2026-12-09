"use client";

import {
  ChevronRight,
  CircleUserRound,
  FolderKanban,
  Home,
  Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/shadcn-ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/shadcn-ui/sidebar";
import { CreateTeamDialog } from "@/features/team/components/create-team-dialog";

export type SidebarTeam = { id: string; name: string; key: string };

// Navigation is a client component for one reason only: active-state
// highlight needs usePathname. Only destinations that actually exist are
// listed — teams and projects arrive as server-resolved DTOs, never
// fetched here.
export function SidebarNav({
  workspaceSlug,
  teams,
  isAdmin,
}: {
  workspaceSlug: string;
  teams: SidebarTeam[];
  isAdmin: boolean;
}) {
  const pathname = usePathname();

  const items = [
    { title: "Home", href: `/${workspaceSlug}`, icon: Home, exact: true },
    {
      title: "My Work",
      href: `/${workspaceSlug}/my-work`,
      icon: CircleUserRound,
      exact: false,
    },
    {
      title: "Members",
      href: `/${workspaceSlug}/settings/members`,
      icon: Users,
      exact: false,
    },
  ];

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
        {isAdmin ? (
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
              const active = pathname.startsWith(
                `/${workspaceSlug}/teams/${team.key}`,
              );
              return (
                <Collapsible
                  key={team.id}
                  defaultOpen={active}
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
    </>
  );
}
