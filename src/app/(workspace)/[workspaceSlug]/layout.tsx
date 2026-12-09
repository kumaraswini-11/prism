import { type ReactNode, Suspense } from "react";

import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/shadcn-ui/sidebar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { cycleDisplayName, getWorkspaceAssignableCycles } from "@/data/cycle";
import { getWorkspaceLabels } from "@/data/label";
import { getWorkspaceProjects } from "@/data/project";
import { getWorkspaceTeams } from "@/data/team";
import { getWorkspaceBySlug, getWorkspaceMembers } from "@/data/workspace";
import { NewIssueDialog } from "@/features/issue/components/new-issue-dialog";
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

// The create surface in the header's reserved right zone. Picker data is
// small, narrow, and cache()-deduped against the sidebar's own reads —
// resolving it inside the layout costs one round of indexed queries, and
// the dialog never fetches client-side. Hidden entirely when the workspace
// has no team: a button that cannot create is a dead control.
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
  const [teams, members, labels, projects, cycles] = await Promise.all([
    getWorkspaceTeams(workspace.id),
    getWorkspaceMembers(workspace.id),
    getWorkspaceLabels(workspace.id),
    getWorkspaceProjects(workspace.id),
    getWorkspaceAssignableCycles(workspace.id),
  ]);
  if (teams.length === 0) {
    return null;
  }
  return (
    <NewIssueDialog
      workspaceSlug={slug}
      data={{
        teams: teams.map((team) => ({
          id: team.id,
          name: team.name,
          key: team.key,
        })),
        members: members.map((member) => ({
          userId: member.userId,
          name: member.name,
        })),
        labels,
        projects: projects.map((project) => ({
          id: project.id,
          name: project.name,
        })),
        cycles: cycles.map((cycle) => ({
          id: cycle.id,
          teamId: cycle.teamId,
          label: cycleDisplayName(cycle),
        })),
      }}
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
  const teams = await getWorkspaceTeams(workspace.id);
  return (
    <>
      <WorkspaceKeymap workspaceSlug={slug} />
      <ShortcutsSheet />
      <CommandPalette
        workspaceSlug={slug}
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
          <div className="ml-auto flex items-center gap-2">
            <Suspense fallback={<Skeleton className="h-8 w-52" />}>
              <CommandPaletteIsland params={params} />
            </Suspense>
            <Suspense fallback={<Skeleton className="h-7 w-24" />}>
              <NewIssueIsland params={params} />
            </Suspense>
          </div>
        </header>
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto p-6">
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}
