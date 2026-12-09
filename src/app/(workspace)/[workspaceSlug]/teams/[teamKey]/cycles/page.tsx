import { Repeat } from "lucide-react";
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
import { requireTeamByKey } from "@/data/team";
import { requireWorkspaceAccess } from "@/data/workspace";
import {
  CycleList,
  type CycleRow,
} from "@/features/cycle/components/cycle-list";
import { NewCycleDialog } from "@/features/cycle/components/new-cycle-dialog";

async function TeamCyclesContent({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug, teamKey } = await params;
  const workspace = await requireWorkspaceAccess(workspaceSlug);
  const team = await requireTeamByKey(workspace.id, teamKey);
  if (!team) {
    notFound();
  }
  const [cycles, progress] = await Promise.all([
    getTeamCycles(workspace.id, team.id),
    getTeamCycleProgress(workspace.id, team.id),
  ]);

  const rows: CycleRow[] = cycles.map((c) => ({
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
        <NewCycleDialog workspaceSlug={workspaceSlug} teamId={team.id} />
      </header>
      {rows.length === 0 ? (
        <EmptyState
          icon={Repeat}
          title="No cycles yet"
          description="Cycles are how the team commits to timeboxed work. Create the first one — it stays upcoming until you activate it."
          action={
            <NewCycleDialog workspaceSlug={workspaceSlug} teamId={team.id} />
          }
        />
      ) : (
        <CycleList
          workspaceSlug={workspaceSlug}
          teamKey={team.key}
          cycles={rows}
          canManage
        />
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
