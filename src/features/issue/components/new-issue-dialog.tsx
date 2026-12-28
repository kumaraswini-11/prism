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
import { actionSubmit } from "@/lib/action-submit";

export type NewIssueData = {
  teams: { id: string; name: string; key: string }[];
  members: { userId: string; name: string }[];
  labels: { id: string; name: string; color: string; teamId: string | null }[];
  cycles: { id: string; teamId: string; label: string }[];
  states: { id: string; teamId: string; name: string; isDefault: boolean }[];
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
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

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
      const detail = (
        event as CustomEvent<{ teamId?: string; stateId?: string }>
      ).detail;
      // A state prefill implies its team — states are team-scoped — so the
      // column quick-add carries only the state and the team follows it.
      const stateTeamId = detail?.stateId
        ? data.states.find((state) => state.id === detail.stateId)?.teamId
        : undefined;
      prefillRouteTeam(detail?.teamId ?? stateTeamId);
      if (
        detail?.stateId &&
        data.states.some((state) => state.id === detail.stateId)
      ) {
        form.setValue("stateId", detail.stateId);
      } else {
        // Reset any previous column quick-add prefill when invoked via `c`.
        form.setValue("stateId", undefined);
      }
    }
    document.addEventListener(NEW_ISSUE_EVENT, onNewIssue);
    return () => document.removeEventListener(NEW_ISSUE_EVENT, onNewIssue);
  }, [listenToShortcut, prefillRouteTeam, data.states, form]);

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
  // Same invariant for states: the picker offers only the chosen team's
  // workflow. Unset means the team's default — exactly what the server
  // falls back to — so the displayed value never lies about the outcome.
  const teamStates = data.states.filter((state) => state.teamId === teamId);
  const stateIdValue = form.watch("stateId");
  const effectiveStateId =
    stateIdValue && teamStates.some((state) => state.id === stateIdValue)
      ? stateIdValue
      : (teamStates.find((state) => state.isDefault)?.id ?? "");

  const onSubmit = actionSubmit(
    form,
    (values) =>
      createIssueAction(workspaceSlug, {
        ...values,
        parentId: parentId ?? null,
      }),
    { onSuccess: () => closeDialog() },
  );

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

  const titleValue = form.watch("title");
  const descriptionValue = form.watch("description");
  const labelIdsValue = form.watch("labelIds");
  const priorityValue = form.watch("priority");
  const assigneeIdValue = form.watch("assigneeId");
  const cycleIdValue = form.watch("cycleId");
  const hasDraft =
    (titleValue ?? "").trim().length > 0 ||
    (descriptionValue ?? "").trim().length > 0 ||
    (labelIdsValue ?? []).length > 0 ||
    (priorityValue ?? 0) !== 0 ||
    Boolean(assigneeIdValue) ||
    Boolean(cycleIdValue);

  function closeDialog() {
    setConfirmingDiscard(false);
    setOpen(false);
  }

  function requestClose() {
    if (hasDraft) {
      // Keep the confirmation inside the same dialog surface. Opening a
      // second modal above an already focus-trapped modal can strand focus.
      setConfirmingDiscard(true);
    } else {
      closeDialog();
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          setConfirmingDiscard(false);
          setOpen(true);
        } else if (confirmingDiscard) {
          // Escape/outside press while confirming backs out to the draft;
          // discarding requires the explicit destructive button.
          setConfirmingDiscard(false);
        } else {
          requestClose();
        }
      }}
    >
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
        {confirmingDiscard ? (
          <>
            <DialogHeader>
              <DialogTitle>Discard this issue?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              What you wrote has not been created yet — closing now loses it.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                autoFocus
                onClick={() => setConfirmingDiscard(false)}
              >
                Keep editing
              </Button>
              <Button
                type="button"
                variant="destructive"
                onClick={() => {
                  form.reset();
                  closeDialog();
                }}
              >
                Discard
              </Button>
            </div>
          </>
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>
                {parentId ? "New sub-issue" : "New issue"}
              </DialogTitle>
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
                        form.setValue("stateId", undefined);
                        // Workspace labels survive a team switch; labels owned
                        // by the previous team do not. Filtering here keeps
                        // hidden, now-unselectable ids out of the submit payload.
                        const currentLabelIds =
                          form.getValues("labelIds") ?? [];
                        form.setValue(
                          "labelIds",
                          currentLabelIds.filter((labelId) =>
                            data.labels.some(
                              (label) =>
                                label.id === labelId &&
                                (label.teamId === null ||
                                  label.teamId === value),
                            ),
                          ),
                        );
                      }}
                      disabled={data.teams.length <= 1 || Boolean(parentId)}
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-36"
                        aria-label="Team"
                      >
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
                <Controller
                  name="stateId"
                  control={form.control}
                  render={({ field }) => (
                    <Select
                      items={teamStates.map((state) => ({
                        value: state.id,
                        label: state.name,
                      }))}
                      value={effectiveStateId}
                      onValueChange={(value) => field.onChange(value)}
                      disabled={teamStates.length === 0}
                    >
                      <SelectTrigger
                        size="sm"
                        className="w-36"
                        aria-label="Status"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {teamStates.map((state) => (
                          <SelectItem key={state.id} value={state.id}>
                            {state.name}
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
                <Controller
                  name="labelIds"
                  control={form.control}
                  render={({ field }) => (
                    <div className="flex flex-wrap gap-1.5">
                      {availableLabels.map((label) => {
                        const current = field.value ?? [];
                        const active = current.includes(label.id);
                        return (
                          <LabelChip
                            key={label.id}
                            name={label.name}
                            color={label.color}
                            active={active}
                            onClick={() =>
                              field.onChange(
                                active
                                  ? current.filter((id) => id !== label.id)
                                  : [...current, label.id],
                              )
                            }
                          />
                        );
                      })}
                    </div>
                  )}
                />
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
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
