"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { createIssueAction } from "@/app/(workspace)/[workspaceSlug]/issues/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/shadcn-ui/field";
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
  PRIORITY_LABELS,
  PriorityIcon,
} from "@/features/issue/components/priority-icon";
import {
  type CreateIssueValues,
  createIssueSchema,
} from "@/features/issue/schemas";
import { cn } from "@/lib/utils";

export type NewIssueData = {
  teams: { id: string; name: string; key: string }[];
  members: { userId: string; name: string }[];
  labels: { id: string; name: string; color: string; teamId: string | null }[];
  projects: { id: string; name: string }[];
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
}: {
  workspaceSlug: string;
  data: NewIssueData;
  defaultTeamId?: string;
  parentId?: string;
  triggerLabel?: string;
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

  const teamId = form.watch("teamId");
  // Workspace labels plus the chosen team's own labels — the write-path
  // invariant mirrored in the picker, so an impossible selection cannot
  // even be offered.
  const availableLabels = data.labels.filter(
    (label) => label.teamId === null || label.teamId === teamId,
  );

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
  const priorityItems = [0, 1, 2, 3, 4].map((p) => ({
    value: String(p),
    label: PRIORITY_LABELS[p] ?? "No priority",
  }));

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline">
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
          <Controller
            name="title"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel htmlFor="issue-title" className="sr-only">
                  Issue title
                </FieldLabel>
                <Input
                  {...field}
                  id="issue-title"
                  placeholder="Issue title"
                  aria-invalid={fieldState.invalid}
                  autoFocus
                />
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : null}
              </Field>
            )}
          />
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
                  onValueChange={field.onChange}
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
            <Controller
              name="priority"
              control={form.control}
              render={({ field }) => (
                <Select
                  items={priorityItems}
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
                    {[0, 1, 2, 3, 4].map((p) => (
                      <SelectItem key={p} value={String(p)}>
                        <span className="flex items-center gap-2">
                          <PriorityIcon priority={p} />
                          {PRIORITY_LABELS[p]}
                        </span>
                      </SelectItem>
                    ))}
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
                  <button
                    key={label.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setLabels((current) =>
                        active
                          ? current.filter((id) => id !== label.id)
                          : [...current, label.id],
                      )
                    }
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs transition-colors",
                      active
                        ? "border-transparent bg-accent font-medium"
                        : "text-muted-foreground hover:bg-accent/50",
                    )}
                  >
                    <span
                      aria-hidden
                      className="size-2 rounded-full"
                      style={{ backgroundColor: label.color }}
                    />
                    {label.name}
                  </button>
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
