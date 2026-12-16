import "server-only";

import { cycleDisplayName, getWorkspaceAssignableCycles } from "@/data/cycle";
import { getWorkspaceLabels } from "@/data/label";
import { getWorkspaceProjects } from "@/data/project";
import { getWorkspaceTeams } from "@/data/team";
import { getWorkspaceWorkflowStates } from "@/data/workflow";
import { getWorkspaceMembers } from "@/data/workspace";
import { NewIssueDialog } from "@/features/issue/components/new-issue-dialog";

// Server adapter for the client creation dialog. Keeping the picker read
// model here lets the global header and contextual team surfaces share one
// composition instead of duplicating five data mappings at every call site.
export async function WorkspaceNewIssue({
  workspaceSlug,
  workspaceId,
  defaultTeamId,
  parentId,
  triggerLabel,
  listenToShortcut = false,
}: {
  workspaceSlug: string;
  workspaceId: string;
  defaultTeamId?: string;
  parentId?: string;
  triggerLabel?: string;
  listenToShortcut?: boolean;
}) {
  const [teams, members, labels, projects, cycles, states] = await Promise.all([
    getWorkspaceTeams(workspaceId),
    getWorkspaceMembers(workspaceId),
    getWorkspaceLabels(workspaceId),
    getWorkspaceProjects(workspaceId),
    getWorkspaceAssignableCycles(workspaceId),
    getWorkspaceWorkflowStates(workspaceId),
  ]);
  if (teams.length === 0) return null;
  // Archived teams leave the active-team read model by design. A contextual
  // create control for one of those teams would preselect a value the server
  // must reject, so the honest rendering is no control at all.
  if (defaultTeamId && !teams.some((team) => team.id === defaultTeamId)) {
    return null;
  }
  return (
    <NewIssueDialog
      workspaceSlug={workspaceSlug}
      defaultTeamId={defaultTeamId}
      parentId={parentId}
      triggerLabel={triggerLabel}
      listenToShortcut={listenToShortcut}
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
        states: states.map((state) => ({
          id: state.id,
          teamId: state.teamId,
          name: state.name,
          isDefault: state.isDefault,
        })),
      }}
    />
  );
}
