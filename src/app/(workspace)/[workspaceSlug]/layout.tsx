import { type ReactNode, Suspense } from "react";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/shadcn-ui/sidebar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getWorkspaceTeams } from "@/data/team";
import { getWorkspaceBySlug, hasWorkspacePermission } from "@/data/workspace";
import {
  AiCopilotPanel,
  AiCopilotTrigger,
} from "@/features/agent/components/ai-copilot-shell";
import { AiWorkspaceProvider } from "@/features/agent/components/ai-workspace-context";
import { WorkspaceNewIssue } from "@/features/issue/components/workspace-new-issue";
import { CommandPalette } from "@/features/workspace/components/command-palette";
import { HeaderBreadcrumb } from "@/features/workspace/components/header-breadcrumb";
import { ShortcutsSheet } from "@/features/workspace/components/shortcuts-sheet";
import { WorkspaceKeymap } from "@/features/workspace/components/workspace-keymap";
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

// The create surface in the header's reserved right zone. Hidden entirely
// when the workspace has no team: a button that cannot create is a dead control.
async function NewIssueIsland({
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
    <WorkspaceNewIssue
      workspaceSlug={slug}
      workspaceId={workspace.id}
      listenToShortcut
    />
  );
}

// cmd/ctrl-K from anywhere in the workspace — the palette is a layout-level
// utility, mounted once, never per-page. Teams arrive server-resolved; the
// palette itself is an interactivity-only client shell.
async function CommandPaletteIsland({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  const workspace = await getWorkspaceBySlug(slug);
  if (!workspace) {
    return null;
  }
  const [teams, canCreateProject, canCreateTeam] = await Promise.all([
    getWorkspaceTeams(workspace.id),
    hasWorkspacePermission(workspace.id, "project", "create"),
    hasWorkspacePermission(workspace.id, "team", "create"),
  ]);
  return (
    <>
      <WorkspaceKeymap workspaceSlug={slug} />
      <ShortcutsSheet />
      <CommandPalette
        workspaceSlug={slug}
        canCreateProject={canCreateProject}
        canCreateTeam={canCreateTeam}
        teams={teams.map((team) => ({
          id: team.id,
          name: team.name,
          key: team.key,
        }))}
      />
    </>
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
    <SidebarProvider className="h-svh">
      {/* Bypass block (WCAG 2.4.1): first focusable element in the shell,
          invisible until focused, jumps keyboard users past the sidebar. */}
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
      >
        Skip to main content
      </a>
      <Suspense fallback={<WorkspaceSidebarSkeleton />}>
        <WorkspaceSidebar params={params} />
      </Suspense>
      <SidebarInset id="main-content" tabIndex={-1}>
        <AiWorkspaceProvider>
          <header className="flex h-12 shrink-0 items-center gap-3 border-b px-4">
            <SidebarTrigger aria-label="Toggle sidebar" />
            <div aria-hidden className="h-4 w-px bg-border" />
            <Suspense fallback={<Skeleton className="h-4 w-32" />}>
              <HeaderContext params={params} />
            </Suspense>
            <div className="ml-auto flex items-center gap-2">
              <Suspense fallback={<Skeleton className="h-8 w-52" />}>
                <CommandPaletteIsland params={params} />
              </Suspense>
              <AiCopilotTrigger />
              <Suspense fallback={<Skeleton className="h-7 w-24" />}>
                <NewIssueIsland params={params} />
              </Suspense>
            </div>
          </header>
          <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
            <div className="min-h-0 min-w-0 flex-1 scrollbar-thin overflow-y-auto p-6">
              {children}
            </div>
            <AiCopilotPanel />
          </div>
        </AiWorkspaceProvider>
      </SidebarInset>
    </SidebarProvider>
  );
}
