import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuSkeleton,
  SidebarRail,
} from "@/components/shadcn-ui/sidebar";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { requireSession } from "@/data/auth";
import { getSidebarProjects } from "@/data/project";
import { getWorkspaceTeams } from "@/data/team";
import {
  getUserWorkspaces,
  hasWorkspacePermission,
  requireWorkspaceAccess,
} from "@/data/workspace";
import { SidebarNav } from "@/features/workspace/components/sidebar-nav";
import { UserMenu } from "@/features/workspace/components/user-menu";
import { WorkspaceSwitcher } from "@/features/workspace/components/workspace-switcher";

// The workspace shell — server-composed: all request-time resolution
// (workspace, workspace list, session user) happens here inside the layout's
// Suspense boundary, and only narrow DTOs cross into the client pieces.
// Structure is final: teams, projects, and views join the middle of this
// exact skeleton as they land — nothing moves.
export async function WorkspaceSidebar({
  params,
}: {
  params: Promise<{ workspaceSlug: string }>;
}) {
  const { workspaceSlug: slug } = await params;
  // Tenancy enforcement at the shell level: the sidebar consumes no
  // workspace data itself, but this check means any future page that forgets
  // its own enforcement still cannot render inside an unauthorized shell.
  // cache() dedupes it against the page's own call — zero extra cost.
  // The slug-independent reads start before the tenancy await — their
  // latency overlaps it instead of queuing behind it.
  const sessionPromise = requireSession();
  const workspacesPromise = getUserWorkspaces();
  const workspace = await requireWorkspaceAccess(slug);
  const [
    session,
    workspaces,
    teams,
    sidebarProjects,
    canCreateTeam,
    canCreateProject,
  ] = await Promise.all([
    sessionPromise,
    workspacesPromise,
    getWorkspaceTeams(workspace.id),
    getSidebarProjects(workspace.id),
    hasWorkspacePermission(workspace.id, "team", "create"),
    hasWorkspacePermission(workspace.id, "project", "create"),
  ]);
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-12 flex-row items-center border-b px-2 py-0">
        <WorkspaceSwitcher
          workspaces={workspaces.map(({ id, name, slug: s }) => ({
            id,
            name,
            slug: s,
          }))}
          currentSlug={slug}
        />
      </SidebarHeader>
      <SidebarContent>
        <SidebarNav
          workspaceSlug={slug}
          teams={teams}
          projects={sidebarProjects.projects}
          hasMoreProjects={sidebarProjects.hasMore}
          canCreateTeam={canCreateTeam}
          canCreateProject={canCreateProject}
        />
      </SidebarContent>
      <SidebarFooter className="p-2">
        <UserMenu
          name={session.user.name}
          email={session.user.email}
          image={session.user.image}
          workspaceSlug={slug}
        />
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

// Mirrors the sidebar's shape so the fallback reads as the same layout
// loading, not a flash of missing navigation.
export function WorkspaceSidebarSkeleton() {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-12 flex-row items-center border-b px-2 py-0">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Skeleton className="size-6 rounded-md" />
          <Skeleton className="h-4 flex-1" />
        </div>
      </SidebarHeader>
      <SidebarContent>
        {[
          { id: "main", count: 2 },
          { id: "teams", count: 3 },
          { id: "projects", count: 4 },
        ].map(({ id, count }, group) => (
          <SidebarGroup key={id}>
            {group > 0 ? <Skeleton className="mx-2 mb-1 h-3 w-12" /> : null}
            <SidebarGroupContent>
              <SidebarMenu>
                {["a", "b", "c", "d"].slice(0, count).map((suffix) => (
                  <SidebarMenuItem key={`${id}-${suffix}`}>
                    <SidebarMenuSkeleton showIcon />
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter className="p-2">
        <div className="flex items-center gap-2 px-2 py-1.5">
          <Skeleton className="size-8 rounded-full" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
