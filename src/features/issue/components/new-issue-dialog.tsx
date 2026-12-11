"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { createIssueAction } from "@/app/(workspace)/[workspaceSlug]/issues/actions";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { Input } from "@/components/shadcn-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { Textarea } from "@/components/shadcn-ui/textarea";
import {
  PRIORITY_OPTIONS,
  PrioritySelectItems,
} from "@/features/issue/components/priority-icon";
import {
  type CreateIssueValues,
  createIssueSchema,
} from "@/features/issue/schemas";
import { LabelChip } from "@/features/label/components/label-chip";
import { NEW_ISSUE_EVENT } from "@/features/workspace/shortcuts";

export type NewIssueData = {
  teams: { id: string; name: string; key: string }[];
  members: { userId: string; name: string }[];
  labels: { id: string; name: string; color: string; teamId: string | null }[];
  projects: { id: string; name: string }[];
  cycles: { id: string; teamId: string; label: string }[];
};

// The workspace-wide create surface. Team is preselected from context when
// the caller knows it (a team page), first team otherwise. State falls to
// the team's default — new work starts at the start of the workflow.
export function NewIssueDialog({
  workspaceSlug,
  data,
  defaultTeamId,
  parentId,
  triggerLabel = "New issue",
  listenToShortcut = false,
}: {
  workspaceSlug: string;
  data: NewIssueData;
  defaultTeamId?: string;
  parentId?: string;
  triggerLabel?: string;
  listenToShortcut?: boolean;
}) {
  const [open, setOpen] = useState(false);

  const [labels, setLabels] = useState<string[]>([]);
  const form = useForm<CreateIssueValues>({
    resolver: zodResolver(createIssueSchema),
    defaultValues: {
      title: "",
      description: "",
      teamId: defaultTeamId ?? data.teams[0]?.id ?? "",
      priority: 0,
      labelIds: [],
      parentId: parentId ?? null,
    },
  });

  const pathname = usePathname();
  const teamRoutePrefix = `/${workspaceSlug}/teams/`;
  const routeTeamKey = pathname.startsWith(teamRoutePrefix)
    ? pathname.slice(teamRoutePrefix.length).split("/")[0]
    : null;
  const routeTeamId = routeTeamKey
    ? data.teams.find((team) => team.key === routeTeamKey.toUpperCase())?.id
    : undefined;

  const prefillRouteTeam = useCallback(
    (explicitTeamId?: string) => {
      if (defaultTeamId) return;
      const nextTeamId = explicitTeamId ?? routeTeamId;
      if (nextTeamId && data.teams.some((team) => team.id === nextTeamId)) {
        form.setValue("teamId", nextTeamId);
      }
    },
    [data.teams, defaultTeamId, form, routeTeamId],
  );

  // Only the workspace-level instance listens for the keymap's `c` chord.
  // Contextual menu actions can pass a team id without opening every mounted
  // dialog instance at once.
  useEffect(() => {
    if (!listenToShortcut) return;
    function onNewIssue(event: Event) {
      setOpen(true);
      const detail = (event as CustomEvent<{ teamId?: string }>).detail;
      prefillRouteTeam(detail?.teamId);
    }
    document.addEventListener(NEW_ISSUE_EVENT, onNewIssue);
    return () => document.removeEventListener(NEW_ISSUE_EVENT, onNewIssue);
  }, [listenToShortcut, prefillRouteTeam]);

  const teamId = form.watch("teamId");
  // Workspace labels plus the chosen team's own labels — the write-path
  // invariant mirrored in the picker, so an impossible selection cannot
  // even be offered.
  const availableLabels = data.labels.filter(
    (label) => label.teamId === null || label.teamId === teamId,
  );
  // Cycles are team-scoped like labels — the picker mirrors the write-path
  // invariant so an impossible selection cannot even be offered.
  const teamCycles = data.cycles.filter((cycle) => cycle.teamId === teamId);

  async function onSubmit(values: CreateIssueValues) {
    const result = await createIssueAction(workspaceSlug, {
      ...values,
      labelIds: labels,
      parentId: parentId ?? null,
    });
    if ("error" in result) {
      form.setError("root", { message: result.error });
      return;
    }
    form.reset();
    setLabels([]);
    setOpen(false);
  }

  const teamItems = data.teams.map((team) => ({
    value: team.id,
    label: team.name,
  }));
  const memberItems = [
    { value: "", label: "Unassigned" },
    ...data.members.map((member) => ({
      value: member.userId,
      label: member.name,
    })),
  ];

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            size="sm"
            variant="outline"
            onClick={() => prefillRouteTeam()}
          >
            <Plus aria-hidden />
            {triggerLabel}
          </Button>
        }
      />
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{parentId ? "New sub-issue" : "New issue"}</DialogTitle>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="title"
            label="Issue title"
            labelSrOnly
          >
            {(field) => (
              <Input {...field} placeholder="Issue title" autoFocus />
            )}
          </FormField>
          <Controller
            name="description"
            control={form.control}
            render={({ field }) => (
              <Textarea
                {...field}
                placeholder="Add a description…"
                aria-label="Issue description"
                rows={4}
              />
            )}
          />

          <div className="flex flex-wrap items-center gap-2">
            <Controller
              name="teamId"
              control={form.control}
              render={({ field }) => (
                <Select
                  items={teamItems}
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);
                    form.setValue("cycleId", null);
                  }}
                  disabled={data.teams.length <= 1 || Boolean(parentId)}
                >
                  <SelectTrigger size="sm" className="w-36" aria-label="Team">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {teamCycles.length > 0 ? (
              <Controller
                name="cycleId"
                control={form.control}
                render={({ field }) => (
                  <Select
                    items={[
                      { value: "", label: "No cycle" },
                      ...teamCycles.map((cycle) => ({
                        value: cycle.id,
                        label: cycle.label,
                      })),
                    ]}
                    value={field.value ?? ""}
                    onValueChange={(value) => field.onChange(value || null)}
                  >
                    <SelectTrigger
                      size="sm"
                      className="w-36"
                      aria-label="Cycle"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No cycle</SelectItem>
                      {teamCycles.map((cycle) => (
                        <SelectItem key={cycle.id} value={cycle.id}>
                          {cycle.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            ) : null}
            <Controller
              name="priority"
              control={form.control}
              render={({ field }) => (
                <Select
                  items={PRIORITY_OPTIONS}
                  value={String(field.value ?? 0)}
                  onValueChange={(value) => field.onChange(Number(value))}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-32"
                    aria-label="Priority"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <PrioritySelectItems />
                  </SelectContent>
                </Select>
              )}
            />
            <Controller
              name="assigneeId"
              control={form.control}
              render={({ field }) => (
                <Select
                  items={memberItems}
                  value={field.value ?? ""}
                  onValueChange={(value) => field.onChange(value || null)}
                >
                  <SelectTrigger
                    size="sm"
                    className="w-36"
                    aria-label="Assignee"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Unassigned</SelectItem>
                    {data.members.map((member) => (
                      <SelectItem key={member.userId} value={member.userId}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {availableLabels.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {availableLabels.map((label) => {
                const active = labels.includes(label.id);
                return (
                  <LabelChip
                    key={label.id}
                    name={label.name}
                    color={label.color}
                    active={active}
                    onClick={() =>
                      setLabels((current) =>
                        active
                          ? current.filter((id) => id !== label.id)
                          : [...current, label.id],
                      )
                    }
                  />
                );
              })}
            </div>
          ) : null}

          {form.formState.errors.root ? (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          ) : null}

          <div className="flex justify-end gap-2">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating…" : "Create issue"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
