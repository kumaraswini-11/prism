"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const ITEMS = [
  { segment: "general", label: "General" },
  { segment: "members", label: "Members" },
  { segment: "labels", label: "Labels" },
  { segment: "teams", label: "Teams" },
] as const;

// Every item in this navigation has the same workspace blast radius. Account
// settings deliberately lives outside this shell; team-owned configuration is
// reached through the Teams index and drilldown.
export function SettingsNav({ workspaceSlug }: { workspaceSlug: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Workspace settings"
      className="flex w-full shrink-0 flex-row flex-wrap gap-1 lg:w-48 lg:flex-col"
    >
      {ITEMS.map((item) => {
        const href = `/${workspaceSlug}/settings/${item.segment}` as Route;
        const active =
          item.segment === "teams"
            ? pathname.startsWith(href)
            : pathname === href;
        return (
          <Link
            key={item.segment}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground",
              active && "bg-accent font-medium text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
