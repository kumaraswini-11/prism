import { type ReactNode, Suspense } from "react";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/shadcn-ui/sidebar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceBySlug } from "@/data/workspace";
import { HeaderBreadcrumb } from "@/features/workspace/components/header-breadcrumb";
import {
  WorkspaceSidebar,
  WorkspaceSidebarSkeleton,
} from "@/features/workspace/components/workspace-sidebar";

// Resolves the workspace name for the header's context zone. cache()
// dedupes this against the sidebar's own resolution within the same
// request — one database read, two consumers.
async function HeaderContext({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await getWorkspaceBySlug(slug);
  if (!workspace) {
    return null;
  }
  return (
    <HeaderBreadcrumb workspaceName={workspace.name} workspaceSlug={slug} />
  );
}

// The workspace shell. cacheComponents rules apply exactly as on pages:
// params is request-time data, so it is awaited inside Suspense boundaries
// by WorkspaceSidebar and HeaderContext — never in this prerendered frame.
// The shell structure itself (provider, inset, trigger bar) is static and
// prerenders. Zone layout: sidebar header = workspace identity, sidebar
// content = navigation, sidebar footer = user identity, header bar =
// trigger + context/breadcrumb, with the right end reserved for utilities
// (search, create) when they exist — empty until then, honestly.
export default function WorkspaceSlugLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ workspaceSlug: string }>;
}) {
  return (
    <SidebarProvider>
      <Suspense fallback={<WorkspaceSidebarSkeleton />}>
        <WorkspaceSidebar params={params} />
      </Suspense>
      <SidebarInset>
        <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
          <SidebarTrigger aria-label="Toggle sidebar" />
          <div aria-hidden className="h-4 w-px bg-border" />
          <Suspense fallback={<Skeleton className="h-4 w-32" />}>
            <HeaderContext params={params} />
          </Suspense>
        </header>
        <div className="flex-1 p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
