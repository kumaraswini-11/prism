"use client";

import { formatDistanceToNow } from "date-fns";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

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
  PRIORITY_LABELS,
  PriorityIcon,
} from "@/features/issue/components/priority-icon";
import { StateIcon } from "@/features/issue/components/state-icon";
import { ESTIMATE_SCALE } from "@/features/issue/schemas";
import { LabelBadge } from "@/features/label/components/label-badge";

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
  children: React.ReactNode;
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
  canDelete,
}: {
  workspaceSlug: string;
  issue: IssueDetailData;
  states: StateOption[];
  members: MemberOption[];
  projects: ProjectOption[];
  canDelete: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [title, setTitle] = useState(issue.title);
  const [description, setDescription] = useState(issue.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const titleDirty = title !== issue.title;
  const descriptionDirty = description !== (issue.description ?? "");
  const dirty = titleDirty || descriptionDirty;

  function update(fields: Record<string, unknown>) {
    setError(null);
    startTransition(async () => {
      const result = await updateIssueAction(workspaceSlug, {
        issueId: issue.id,
        ...fields,
      });
      if ("error" in result) {
        setError(result.error);
      }
    });
  }

  async function saveText() {
    setError(null);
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
      setError(result.error);
    }
  }

  async function confirmDelete() {
    const result = await deleteIssueAction(workspaceSlug, issue.id);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    router.push(`/${workspaceSlug}` as import("next").Route);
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
  const priorityItems = [0, 1, 2, 3, 4].map((p) => ({
    value: String(p),
    label: PRIORITY_LABELS[p] ?? "No priority",
  }));
  const estimateItems = [
    { value: "", label: "No estimate" },
    ...ESTIMATE_SCALE.map((e) => ({ value: String(e), label: `${e} points` })),
  ];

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
            className="h-auto border-transparent px-0 text-xl font-semibold shadow-none focus-visible:border-input"
          />
        </div>

        <div className="space-y-2">
          <Textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            aria-label="Issue description"
            placeholder="Add a description…"
            rows={5}
            className="border-transparent px-0 shadow-none focus-visible:border-input"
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

        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>

      <aside className="w-full shrink-0 space-y-3 rounded-md border p-3 lg:w-64">
        <PropertyRow label="State">
          <Select
            items={stateItems}
            value={issue.stateId}
            onValueChange={(value) => update({ stateId: value })}
            disabled={isPending}
          >
            <SelectTrigger size="sm" className="w-full">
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
            items={priorityItems}
            value={String(issue.priority)}
            onValueChange={(value) => update({ priority: Number(value) })}
            disabled={isPending}
          >
            <SelectTrigger size="sm" className="w-full">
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
        </PropertyRow>

        <PropertyRow label="Assignee">
          <Select
            items={memberItems}
            value={issue.assigneeId ?? ""}
            onValueChange={(value) => update({ assigneeId: value || null })}
            disabled={isPending}
          >
            <SelectTrigger size="sm" className="w-full">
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
                      className="size-4"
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
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">No estimate</SelectItem>
              {ESTIMATE_SCALE.map((points) => (
                <SelectItem key={points} value={String(points)}>
                  {points} points
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </PropertyRow>

        <PropertyRow label="Due date">
          <Input
            type="date"
            className="h-8"
            value={issue.dueDate ?? ""}
            disabled={isPending}
            onChange={(event) =>
              update({ dueDate: event.target.value || null })
            }
          />
        </PropertyRow>

        <PropertyRow label="Project">
          <Select
            items={projectItems}
            value={issue.projectId ?? ""}
            onValueChange={(value) => update({ projectId: value || null })}
            disabled={isPending}
          >
            <SelectTrigger size="sm" className="w-full">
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

        {issue.labels.length > 0 ? (
          <PropertyRow label="Labels">
            <div className="flex flex-wrap gap-1">
              {issue.labels.map((label) => (
                <LabelBadge
                  key={label.id}
                  name={label.name}
                  color={label.color}
                />
              ))}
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
                    onClick={() => setConfirmOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button variant="destructive" onClick={confirmDelete}>
                    Delete permanently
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

// Kept for the timeline's relative timestamps — one import site for the
// formatting decision.
export function relativeTime(date: Date): string {
  return formatDistanceToNow(date, { addSuffix: true });
}
