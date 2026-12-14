import { ArrowLeft } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { Button } from "@/components/shadcn-ui/button";
import { getWorkspaceBySlug, getWorkspaceDestination } from "@/data/workspace";
import { AccountSettingsNav } from "@/features/settings/components/account-settings-nav";

export type AccountSearchParams = Promise<{ from?: string | string[] }>;

export async function readAccountFrom(
  searchParams: AccountSearchParams,
): Promise<string | undefined> {
  const query = await searchParams;
  const from = Array.isArray(query.from) ? query.from[0] : query.from;
  return from || undefined;
}

export async function AccountSettingsShell({
  from,
  title,
  description,
  children,
}: {
  from?: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const fromWorkspace = from ? await getWorkspaceBySlug(from) : null;
  const fallbackDestination = fromWorkspace
    ? null
    : await getWorkspaceDestination();
  const backHref = (
    fromWorkspace ? `/${fromWorkspace.slug}` : fallbackDestination
  ) as Route;
  const backLabel = fromWorkspace ? `Back to ${fromWorkspace.name}` : "Back";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Button
          render={<Link href={backHref} />}
          nativeButton={false}
          variant="ghost"
          size="sm"
          className="-ml-2 w-fit text-muted-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          {backLabel}
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
      </div>

      <div className="flex flex-col gap-6 md:flex-row md:gap-10">
        <AccountSettingsNav from={from} />
        <div className="flex max-w-3xl min-w-0 flex-1 flex-col gap-6">
          {children}
        </div>
      </div>
    </div>
  );
}
