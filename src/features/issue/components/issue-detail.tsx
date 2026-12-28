"use client";

import { Trash2 } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState, useTransition } from "react";

import {
  deleteIssueAction,
  updateIssueAction,
} from "@/app/(workspace)/[workspaceSlug]/issues/actions";
import { GenericAvatar } from "@/components/generic-avatar";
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
import { StateIcon } from "@/features/issue/components/state-icon";
import {
  ESTIMATE_OPTIONS,
  EstimateSelectItems,
} from "@/features/issue/estimates";
import { LabelChip } from "@/features/label/components/label-chip";

// The shapes crossing the server/client boundary — narrow DTOs, never
// drizzle rows.
export type IssueDetailData = {
  id: string;
  teamKey: string;
  number: number;
  title: string;
  description: string | null;
  stateId: string;
  priority: number;
  estimate: number | null;
  assigneeId: string | null;
  projectId: string | null;
  cycleId: string | null;
  dueDate: string | null;
  labels: { id: string; name: string; color: string }[];
};

export type StateOption = {
  id: string;
  name: string;
  color: string;
  category: string;
};
export type MemberOption = {
  userId: string;
  name: string;
  image: string | null;
};
export type ProjectOption = { id: string; name: string };

function PropertyRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">
        {label}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

// The issue detail client surface: inline editing with explicit save (never
// type-to-save — half-written text must not become record), and a
// properties rail where every control writes exactly one field through the
// change-set action.
export function IssueDetail({
  workspaceSlug,
  issue,
  states,
  members,
  projects,
  cycles,
  availableLabels,
  parent,
  canDelete,
}: {
  workspaceSlug: string;
  issue: IssueDetailData;
  states: StateOption[];
  members: MemberOption[];
  projects: ProjectOption[];
  cycles: { id: string; name: string }[];
  availableLabels: { id: string; name: string; color: string }[];
  parent: { id: string; teamKey: string; number: number; title: string } | null;
  canDelete: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description ?? "");
  const [dueDateInput, setDueDateInput] = useState(issue.dueDate ?? "");
  const [textError, setTextError] = useState<string | null>(null);
  const [railError, setRailError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    setTitle(issue.title);
  }, [issue.title]);

  useEffect(() => {
    setDescription(issue.description ?? "");
  }, [issue.description]);

  useEffect(() => {
    setDueDateInput(issue.dueDate ?? "");
  }, [issue.dueDate]);

  const titleDirty = title !== issue.title;
  const descriptionDirty = description !== (issue.description ?? "");
  const dirty = titleDirty || descriptionDirty;

  // Warn before unload while explicit-save text is dirty — the draft is the
  // user's unrecoverable work. In-app SPA navigation has no framework hook;
  // this covers refresh, close, and external navigation.
  useEffect(() => {
    if (!dirty) {
      return;
    }
    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warnBeforeUnload);
    return () => window.removeEventListener("beforeunload", warnBeforeUnload);
  }, [dirty]);

  function update(fields: Record<string, unknown>) {
    setRailError(null);
    startTransition(async () => {
      const result = await updateIssueAction(workspaceSlug, {
        issueId: issue.id,
        ...fields,
      });
      if ("error" in result) {
        setRailError(result.error);
      }
    });
  }

  function saveText() {
    setTextError(null);
    startTransition(async () => {
      const fields: Record<string, unknown> = {};
      if (titleDirty) {
        fields.title = title;
      }
      if (descriptionDirty) {
        fields.description = description;
      }
      const result = await updateIssueAction(workspaceSlug, {
        issueId: issue.id,
        ...fields,
      });
      if ("error" in result) {
        setTextError(result.error);
      }
    });
  }

  function confirmDelete() {
    setRailError(null);
    startTransition(async () => {
      const result = await deleteIssueAction(workspaceSlug, issue.id);
      if ("error" in result) {
        setRailError(result.error);
        setConfirmOpen(false);
        return;
      }
      router.push(`/${workspaceSlug}` as Route);
    });
  }

  const stateItems = states.map((s) => ({ value: s.id, label: s.name }));
  const memberItems = [
    { value: "", label: "Unassigned" },
    ...members.map((m) => ({ value: m.userId, label: m.name })),
  ];
  const projectItems = [
    { value: "", label: "No project" },
    ...projects.map((p) => ({ value: p.id, label: p.name })),
  ];
  const estimateItems = ESTIMATE_OPTIONS;

  return (
    <div className="flex flex-1 flex-col gap-6 py-2 lg:flex-row lg:items-start">
      <div className="min-w-0 flex-1 space-y-5">
        <div className="space-y-1">
          <span className="text-xs text-muted-foreground tabular-nums">
            {issue.teamKey}-{issue.number}
          </span>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            aria-label="Issue title"
            className="-ml-2 h-auto rounded-md border-transparent bg-transparent px-2 text-xl font-semibold shadow-none hover:border-input/60 focus-visible:border-input dark:bg-transparent"
          />
        </div>

        <div className="space-y-2">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-label="Issue description"
            placeholder="Add a description…"
            rows={5}
            className="rounded-md border-input/50 bg-transparent shadow-none hover:border-input focus-visible:border-input dark:bg-transparent"
          />
          {dirty ? (
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={saveText} disabled={isPending}>
                Save
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={isPending}
                onClick={() => {
                  setTitle(issue.title);
                  setDescription(issue.description ?? "");
                }}
              >
                Discard
              </Button>
            </div>
          ) : null}
        </div>

        {textError ? (
          <p role="alert" className="text-sm text-destructive">
            {textError}
          </p>
        ) : null}
      </div>

      <aside className="w-full shrink-0 space-y-3 rounded-md border p-3 lg:w-64">
        {railError ? (
          <p role="alert" className="text-xs text-destructive">
            {railError}
          </p>
        ) : null}
        <PropertyRow label="State">
          <Select
            items={stateItems}
            value={issue.stateId}
            onValueChange={(value) => update({ stateId: value })}
            disabled={isPending}
          >
            <SelectTrigger aria-label="State" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {states.map((state) => (
                <SelectItem key={state.id} value={state.id}>
                  <span className="flex items-center gap-2">
                    <StateIcon category={state.category} color={state.color} />
                    {state.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PropertyRow>

        <PropertyRow label="Priority">
          <Select
            items={PRIORITY_OPTIONS}
            value={String(issue.priority)}
            onValueChange={(value) => update({ priority: Number(value) })}
            disabled={isPending}
          >
            <SelectTrigger aria-label="Priority" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <PrioritySelectItems />
            </SelectContent>
          </Select>
        </PropertyRow>

        <PropertyRow label="Assignee">
          <Select
            items={memberItems}
            value={issue.assigneeId ?? ""}
            onValueChange={(value) => update({ assigneeId: value || null })}
            disabled={isPending}
          >
            <SelectTrigger aria-label="Assignee" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">Unassigned</SelectItem>
              {members.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  <span className="flex items-center gap-2">
                    <GenericAvatar
                      name={member.name}
                      src={member.image ?? undefined}
                      size="xs"
                    />
                    {member.name}
                  </span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PropertyRow>

        <PropertyRow label="Estimate">
          <Select
            items={estimateItems}
            value={issue.estimate ? String(issue.estimate) : ""}
            onValueChange={(value) =>
              update({ estimate: value ? Number(value) : null })
            }
            disabled={isPending}
          >
            <SelectTrigger aria-label="Estimate" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <EstimateSelectItems />
            </SelectContent>
          </Select>
        </PropertyRow>

        <PropertyRow label="Due date">
          <Input
            type="date"
            aria-label="Due date"
            className="h-8"
            value={dueDateInput}
            disabled={isPending}
            onChange={(event) => setDueDateInput(event.target.value)}
            onBlur={() => {
              const normalized = dueDateInput.trim();
              if (normalized === (issue.dueDate ?? "")) return;
              if (normalized && !/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
                setDueDateInput(issue.dueDate ?? "");
                return;
              }
              update({ dueDate: normalized || null });
            }}
          />
        </PropertyRow>

        {parent ? (
          <PropertyRow label="Parent">
            <Link
              href={
                `/${workspaceSlug}/issues/${parent.teamKey}-${parent.number}` as Route
              }
              className="inline-flex items-center gap-1.5 truncate text-sm hover:underline"
            >
              <span className="shrink-0 text-muted-foreground">
                {parent.teamKey}-{parent.number}
              </span>
              <span className="truncate">{parent.title}</span>
            </Link>
          </PropertyRow>
        ) : null}

        <PropertyRow label="Project">
          <Select
            items={projectItems}
            value={issue.projectId ?? ""}
            onValueChange={(value) => update({ projectId: value || null })}
            disabled={isPending}
          >
            <SelectTrigger aria-label="Project" size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">No project</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PropertyRow>

        {cycles.length > 0 ? (
          <PropertyRow label="Cycle">
            <Select
              items={[
                { value: "", label: "No cycle" },
                ...cycles.map((cycle) => ({
                  value: cycle.id,
                  label: cycle.name,
                })),
              ]}
              value={issue.cycleId ?? ""}
              onValueChange={(value) => update({ cycleId: value || null })}
              disabled={isPending}
            >
              <SelectTrigger aria-label="Cycle" size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">No cycle</SelectItem>
                {cycles.map((cycle) => (
                  <SelectItem key={cycle.id} value={cycle.id}>
                    {cycle.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </PropertyRow>
        ) : null}

        {availableLabels.length > 0 ? (
          <PropertyRow label="Labels">
            <div className="flex flex-wrap gap-1">
              {availableLabels.map((label) => {
                const active = issue.labels.some((l) => l.id === label.id);
                return (
                  <LabelChip
                    key={label.id}
                    name={label.name}
                    color={label.color}
                    active={active}
                    disabled={isPending}
                    onClick={() =>
                      update({
                        labelIds: active
                          ? issue.labels
                              .filter((l) => l.id !== label.id)
                              .map((l) => l.id)
                          : [...issue.labels.map((l) => l.id), label.id],
                      })
                    }
                  />
                );
              })}
            </div>
          </PropertyRow>
        ) : null}

        {canDelete ? (
          <div className="border-t pt-3">
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <DialogTrigger
                render={
                  <Button variant="destructive" size="sm" className="w-full">
                    <Trash2 aria-hidden />
                    Delete issue
                  </Button>
                }
              />
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Delete this issue?</DialogTitle>
                  <DialogDescription>
                    {issue.teamKey}-{issue.number} will be permanently deleted.
                    Comments go with it, sub-issues are detached, and the number
                    is never reused. This cannot be undone.
                  </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button
                    variant="outline"
                    disabled={isPending}
                    onClick={() => setConfirmOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={isPending}
                    onClick={confirmDelete}
                  >
                    {isPending ? "Deleting…" : "Delete permanently"}
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
