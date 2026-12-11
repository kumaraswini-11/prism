"use client";

import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const SECTIONS = [
  { href: "/settings/account/profile", label: "Profile" },
  { href: "/settings/account/security", label: "Security" },
] as const;

// Account settings are global, so this is a local account navigation rail —
// deliberately not the workspace sidebar, whose objects all belong to one
// tenant. Each destination is a real route so security data stays out of the
// profile read path and future sections can be added without one long page.
export function AccountSettingsNav({ from }: { from?: string }) {
  const pathname = usePathname();
  const query = from ? `?from=${encodeURIComponent(from)}` : "";

  return (
    <nav
      aria-label="Account settings sections"
      className="flex w-full shrink-0 flex-row flex-wrap gap-1 md:sticky md:top-6 md:w-44 md:flex-col md:self-start"
    >
      {SECTIONS.map((section) => {
        const active = pathname === section.href;
        return (
          <Link
            key={section.href}
            href={`${section.href}${query}` as Route}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-md px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground",
              active && "bg-accent font-medium text-foreground",
            )}
          >
            {section.label}
          </Link>
        );
      })}
    </nav>
  );
}
