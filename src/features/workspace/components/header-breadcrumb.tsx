"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/shadcn-ui/breadcrumb";

// The header's context zone. The trail is derived from the URL — the single
// source of navigation truth — so it stays correct automatically as deeper
// routes (team → project → issue) land in later phases. Depth-2 today,
// real breadcrumbs tomorrow; the zone never restructures.
export function HeaderBreadcrumb({
  workspaceName,
  workspaceSlug,
}: {
  workspaceName: string;
  workspaceSlug: string;
}) {
  const pathname = usePathname();
  // Opaque id segments (uuids) carry no information a human can use — the
  // entity's own page heading is the name, so the crumb simply omits them
  // rather than rendering machine noise like "D90f7f02 Ae4b …".
  const segments = pathname
    .split("/")
    .filter(Boolean)
    .slice(1)
    .filter(
      (segment) =>
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
          segment,
        ),
    );

  function humanize(segment: string) {
    // Issue identifiers (BVI-123) are not slugs — the hyphen is the
    // canonical format, and title-casing them would invent spaces that
    // the identifier does not have.
    if (/^[A-Z]+-\d+$/.test(segment)) {
      return segment;
    }
    return segment
      .split("-")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }

  return (
    <Breadcrumb className="min-w-0">
      <BreadcrumbList>
        <BreadcrumbItem className="min-w-0">
          {segments.length === 0 ? (
            <BreadcrumbPage className="truncate font-medium">
              {workspaceName}
            </BreadcrumbPage>
          ) : (
            <BreadcrumbLink
              render={
                <Link href={`/${workspaceSlug}` as import("next").Route} />
              }
              className="truncate"
            >
              {workspaceName}
            </BreadcrumbLink>
          )}
        </BreadcrumbItem>
        {segments.map((segment, index) => {
          const isLast = index === segments.length - 1;
          return (
            <Fragment key={segment}>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="min-w-0">
                {isLast ? (
                  <BreadcrumbPage className="truncate font-medium">
                    {humanize(segment)}
                  </BreadcrumbPage>
                ) : (
                  <span className="truncate text-muted-foreground">
                    {humanize(segment)}
                  </span>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
