"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  activateCycleAction,
  completeCycleAction,
} from "@/app/(workspace)/[workspaceSlug]/teams/[teamKey]/cycles/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { cn } from "@/lib/utils";

export type CycleRow = {
  id: string;
  number: number;
  name: string | null;
  startsOn: string;
  endsOn: string;
  status: "upcoming" | "active" | "completed";
  progress: { total: number; done: number };
  isOverdue: boolean;
  daysRemaining: number;
  displayName: string;
};

function formatRange(startsOn: string, endsOn: string): string {
  const fmt = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  return `${fmt(startsOn)} – ${fmt(endsOn)}`;
}

function ProgressBar({ done, total }: { done: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return (
    <span className="flex items-center gap-2">
      <span
        role="progressbar"
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-24 overflow-hidden rounded-full bg-muted"
      >
        <span
          className="block h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {percent}%
      </span>
    </span>
  );
}

function CompleteCycleButton({
  workspaceSlug,
  cycle,
}: {
  workspaceSlug: string;
  cycle: CycleRow;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const unfinished = cycle.progress.total - cycle.progress.done;

  function confirm() {
    setError(null);
    startTransition(async () => {
      const result = await completeCycleAction(workspaceSlug, cycle.id);
      if ("error" in result) {
        setError(result.error ?? "Could not complete the cycle.");
        return;
      }
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline">
            Complete cycle
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Complete {cycle.displayName}?</DialogTitle>
          <DialogDescription>
            {unfinished > 0 ? (
              <>
                {unfinished} unfinished {unfinished === 1 ? "issue" : "issues"}{" "}
                roll into the next cycle — created from the team's cadence if it
                isn't planned yet. Done issues stay behind as the record of what
                shipped.
              </>
            ) : (
              <>
                Every issue is done — nothing rolls over. The cycle closes
                clean.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button onClick={confirm} disabled={isPending}>
            {isPending ? "Completing…" : "Complete cycle"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ActivateCycleButton({
  workspaceSlug,
  cycle,
}: {
  workspaceSlug: string;
  cycle: CycleRow;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function activate() {
    setError(null);
    startTransition(async () => {
      const result = await activateCycleAction(workspaceSlug, cycle.id);
      if ("error" in result) {
        setError(result.error ?? "Could not activate the cycle.");
        return;
      }
      router.refresh();
    });
  }

  return (
    <span className="flex items-center gap-2">
      <Button
        size="sm"
        variant="outline"
        onClick={activate}
        disabled={isPending}
      >
        {isPending ? "Activating…" : "Activate"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </span>
  );
}

const STATUS_COPY: Record<CycleRow["status"], string> = {
  active: "Active",
  upcoming: "Upcoming",
  completed: "Completed",
};

// One row per cycle, honest about everything: progress is computed, the
// overdue nudge is display logic (never a mutation), and every action is an
// explicit user choice — nothing in this system moves on its own (spec 005).
export function CycleList({
  workspaceSlug,
  teamKey,
  cycles,
  canManage,
}: {
  workspaceSlug: string;
  teamKey: string;
  cycles: CycleRow[];
  canManage: boolean;
}) {
  const active = cycles.filter((c) => c.status === "active");
  const upcoming = cycles.filter((c) => c.status === "upcoming");
  const completed = cycles.filter((c) => c.status === "completed");
  const ordered = [...active, ...upcoming, ...completed];

  return (
    <ul className="flex flex-col gap-3">
      {ordered.map((cycle) => (
        <li
          key={cycle.id}
          className={cn(
            "rounded-lg border p-4",
            cycle.status === "active" && "border-primary/40",
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-medium">{cycle.displayName}</h2>
                  <span
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-xs",
                      cycle.status === "active"
                        ? "border-primary/40 text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {STATUS_COPY[cycle.status]}
                  </span>
                  {cycle.isOverdue ? (
                    <span className="rounded-full border border-destructive/40 px-2 py-0.5 text-xs text-destructive">
                      Ended {-cycle.daysRemaining}{" "}
                      {cycle.daysRemaining === -1 ? "day" : "days"} ago
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatRange(cycle.startsOn, cycle.endsOn)}
                  {cycle.status === "active" && !cycle.isOverdue ? (
                    <>
                      {" "}
                      · {cycle.daysRemaining}{" "}
                      {cycle.daysRemaining === 1 ? "day" : "days"} left
                    </>
                  ) : null}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <ProgressBar
                done={cycle.progress.done}
                total={cycle.progress.total}
              />
              <span className="text-xs text-muted-foreground">
                {cycle.progress.done}/{cycle.progress.total} done
              </span>
              <Link
                href={
                  `/${workspaceSlug}/teams/${teamKey}/issues?cycle=${cycle.id}` as import("next").Route
                }
                className="text-xs text-muted-foreground underline-offset-4 hover:underline"
              >
                View issues
              </Link>
              {canManage && cycle.status === "upcoming" ? (
                <ActivateCycleButton
                  workspaceSlug={workspaceSlug}
                  cycle={cycle}
                />
              ) : null}
              {canManage && cycle.status === "active" ? (
                <CompleteCycleButton
                  workspaceSlug={workspaceSlug}
                  cycle={cycle}
                />
              ) : null}
            </div>
          </div>
          {cycle.isOverdue ? (
            <p className="mt-3 text-xs text-muted-foreground">
              This cycle has ended. Complete it to roll{" "}
              {cycle.progress.total - cycle.progress.done} unfinished{" "}
              {cycle.progress.total - cycle.progress.done === 1
                ? "issue"
                : "issues"}{" "}
              into the next one — nothing happens on its own.
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
