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

const UUID_SEGMENT =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// `/teams` and `/issues` are grouping segments, not pages — their first
// useful routes are `/teams/[teamKey]` and `/issues/[issueKey]`. Every other
// accumulated breadcrumb path is a real workspace route today.
function isNavigableCrumb(pathSegments: string[]) {
  return !(
    pathSegments.length === 1 &&
    (pathSegments[0] === "teams" || pathSegments[0] === "issues")
  );
}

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
  // Crumbs accumulate real ancestor paths so every non-terminal crumb is a
  // working link — a breadcrumb that cannot navigate is decoration wearing
  // navigation's costume. Opaque id segments (uuids) carry no information a
  // human can use — the entity's own page heading is the name, so the crumb
  // omits them rather than rendering machine noise like "D90f7f02 Ae4b …" —
  // but they still contribute to the accumulated path of their descendants.
  const crumbs: { label: string; href: string }[] = [];
  const pathSegments: string[] = [];
  let acc = `/${workspaceSlug}`;
  for (const segment of pathname.split("/").filter(Boolean).slice(1)) {
    pathSegments.push(segment);
    acc += `/${segment}`;
    if (UUID_SEGMENT.test(segment) || !isNavigableCrumb(pathSegments)) {
      continue;
    }
    crumbs.push({ label: humanize(segment), href: acc });
  }

  function humanize(segment: string) {
    // Issue identifiers (BVI-123, ENG2-45) are not slugs — the hyphen is the
    // canonical format, and title-casing them would invent spaces that
    // the identifier does not have.
    if (/^[A-Z][A-Z0-9]{0,6}-\d+$/.test(segment)) {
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
          {crumbs.length === 0 ? (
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
        {crumbs.map((crumb) => {
          // A crumb is the current page only when its path IS the URL —
          // omitted trailing segments (uuids) mean the last visible crumb
          // is an ancestor on detail pages, and aria-current must not lie.
          const isCurrentPage = crumb.href === pathname;
          return (
            // Keyed by accumulated href — unique per ancestor path even
            // when sibling segments share a name.
            <Fragment key={crumb.href}>
              <BreadcrumbSeparator />
              <BreadcrumbItem className="min-w-0">
                {isCurrentPage ? (
                  <BreadcrumbPage className="truncate font-medium">
                    {crumb.label}
                  </BreadcrumbPage>
                ) : (
                  <BreadcrumbLink
                    render={<Link href={crumb.href as import("next").Route} />}
                    className="truncate"
                  >
                    {crumb.label}
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
