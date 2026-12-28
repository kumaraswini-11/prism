import { Repeat } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { EmptyState } from "@/components/empty-state";
import { Skeleton } from "@/components/shadcn-ui/skeleton";
import {
  cycleDaysRemaining,
  cycleDisplayName,
  getTeamCycleProgress,
  getTeamCycles,
  isCycleOverdue,
} from "@/data/cycle";
import { getTeamByKey } from "@/data/team";
import {
  hasWorkspacePermission,
  requireWorkspaceAccess,
} from "@/data/workspace";
import {
  CycleList,
  type CycleRow,
} from "@/features/cycle/components/cycle-list";
import { NewCycleDialog } from "@/features/cycle/components/new-cycle-dialog";

export const metadata: Metadata = {
  title: "Cycles",
};

async function TeamCyclesContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug, teamKey } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const team = await getTeamByKey(workspace.id, teamKey);
  if (!team) {
    notFound();
  }
  const [cycles, progress, canCreate, canManage] = await Promise.all([
    getTeamCycles(workspace.id, team.id),
    getTeamCycleProgress(workspace.id, team.id),
    hasWorkspacePermission(workspace.id, "cycle", "create"),
    hasWorkspacePermission(workspace.id, "cycle", "update"),
  ]);

  const rows: CycleRow[] = cycles.items.map((c) => ({
    id: c.id,
    number: c.number,
    name: c.name,
    startsOn: c.startsOn,
    endsOn: c.endsOn,
    status: c.status,
    progress: progress.get(c.id) ?? { total: 0, done: 0 },
    isOverdue: isCycleOverdue(c),
    daysRemaining: cycleDaysRemaining(c),
    displayName: cycleDisplayName(c),
  }));

  return (
    <div className="flex flex-col gap-4 py-2">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold">{team.name} · Cycles</h1>
          <p className="text-sm text-muted-foreground">
            Timeboxed commitments. Nothing starts or ends on its own — you
            activate and complete cycles explicitly.
          </p>
        </div>
        {canCreate ? (
          <NewCycleDialog workspaceSlug={workspaceSlug} teamId={team.id} />
        ) : null}
      </header>
      {rows.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No cycles yet"
          description="Cycles are how the team commits to timeboxed work. Create the first one — it stays upcoming until you activate it."
          action={
            canCreate ? (
              <NewCycleDialog workspaceSlug={workspaceSlug} teamId={team.id} />
            ) : undefined
          }
        />
      ) : (
        <>
          <CycleList
            workspaceSlug={workspaceSlug}
            teamKey={team.key}
            cycles={rows}
            canManage={canManage}
          />
          {cycles.hasMore ? (
            <p className="text-xs text-muted-foreground">
              Showing the {cycles.items.length} most recent cycles.
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

export default function TeamCyclesPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-col gap-4 py-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      }
    >
      <TeamCyclesContent params={params} />
    </Suspense>
  );
}
