"use client";

import { Home, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/shadcn-ui/sidebar";

// Navigation is a client component for one reason only: the active-state
// highlight needs usePathname. Items are derived from the workspace slug —
// only destinations that actually exist are listed here. When teams,
// projects, and views land, they join this list; nothing moves.
export function SidebarNav({ workspaceSlug }: { workspaceSlug: string }) {
  const pathname = usePathname();

  const items = [
    {
      title: "Home",
      href: `/${workspaceSlug}`,
      icon: Home,
      exact: true,
    },
    {
      title: "Members",
      href: `/${workspaceSlug}/settings/members`,
      icon: Users,
      exact: false,
    },
  ];

  return (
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
  );
}
