"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  activateCycleAction,
  completeCycleAction,
} from "@/app/(workspace)/[workspaceSlug]/teams/[teamKey]/cycles/actions";
import { ProgressBar } from "@/components/progress-bar";
import { Badge } from "@/components/shadcn-ui/badge";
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
import { formatDateShort } from "@/lib/date";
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
  return `${formatDateShort(startsOn)} – ${formatDateShort(endsOn)}`;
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
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={isPending}
          >
            Cancel
          </Button>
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
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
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
                  <Badge
                    variant="outline"
                    className={cn(
                      cycle.status === "active"
                        ? "border-primary/40 text-primary"
                        : "text-muted-foreground",
                    )}
                  >
                    {STATUS_COPY[cycle.status]}
                  </Badge>
                  {cycle.isOverdue ? (
                    <Badge
                      variant="outline"
                      className="border-destructive/40 text-destructive"
                    >
                      Ended {-cycle.daysRemaining}{" "}
                      {cycle.daysRemaining === -1 ? "day" : "days"} ago
                    </Badge>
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
