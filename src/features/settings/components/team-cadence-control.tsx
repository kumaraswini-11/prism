"use client";

import { updateTeamCadenceAction } from "@/app/(workspace)/[workspaceSlug]/settings/teams/actions";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import { TEAM_CADENCE_WEEKS, type TeamCadenceWeeks } from "@/lib/team-settings";

export function TeamCadenceControl({
  slug,
  teamId,
  value,
}: {
  slug: string;
  teamId: string;
  value: number | null;
}) {
  const { error, isPending, run } = useSettingsAction();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <Select
          value={String(value ?? 0)}
          disabled={isPending}
          items={[
            { label: "No cadence", value: "0" },
            ...TEAM_CADENCE_WEEKS.map((n) => ({
              label: `${n} week${n === 1 ? "" : "s"}`,
              value: String(n),
            })),
          ]}
          onValueChange={(next) =>
            run(() =>
              updateTeamCadenceAction(slug, {
                teamId,
                cadenceWeeks: Number(next) as 0 | TeamCadenceWeeks,
              }),
            )
          }
        >
          <SelectTrigger aria-label="Rollover cadence" className="w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">No cadence</SelectItem>
            {TEAM_CADENCE_WEEKS.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n} week{n === 1 ? "" : "s"}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <p className="text-xs text-muted-foreground">
        Cadence is used only when completing a cycle must create the next one.
      </p>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}
