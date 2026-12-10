"use client";

import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";

import { updateProjectAction } from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { Input } from "@/components/shadcn-ui/input";
import { Textarea } from "@/components/shadcn-ui/textarea";

// Edit-everything in one dialog — the lifecycle fields the create dialog
// never asked for. Server truth is revalidated on submit; this dialog owns
// only draft state. Date inputs are plain date types: yyyy-mm-dd end to
// end, no timezone arithmetic anywhere, matching the schema's design.
const STATUSES = [
  { value: "backlog", label: "Backlog" },
  { value: "planned", label: "Planned" },
  { value: "started", label: "Started" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Completed" },
  { value: "canceled", label: "Canceled" },
] as const;

type Project = {
  id: string;
  name: string;
  description: string | null;
  status: (typeof STATUSES)[number]["value"];
  leadId: string | null;
  startDate: string | null;
  targetDate: string | null;
};

export function EditProjectDialog({
  workspaceSlug,
  project,
  members,
}: {
  workspaceSlug: string;
  project: Project;
  members: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await updateProjectAction(workspaceSlug, {
        projectId: project.id,
        name: String(data.get("name") ?? ""),
        description: String(data.get("description") ?? "") || null,
        status: String(data.get("status") ?? project.status),
        leadId: String(data.get("leadId") ?? "") || null,
        startDate: String(data.get("startDate") ?? "") || null,
        targetDate: String(data.get("targetDate") ?? "") || null,
      });
      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setOpen(false);
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant="outline" size="sm" aria-label="Edit project" />
        }
      >
        <Pencil aria-hidden className="size-3.5" />
        Edit
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit project</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="ep-name" className="text-sm font-medium">
              Name
            </label>
            <Input
              id="ep-name"
              name="name"
              defaultValue={project.name}
              required
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="ep-desc" className="text-sm font-medium">
              Description
            </label>
            <Textarea
              id="ep-desc"
              name="description"
              defaultValue={project.description ?? ""}
              rows={3}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="ep-status" className="text-sm font-medium">
                Status
              </label>
              <select
                id="ep-status"
                name="status"
                defaultValue={project.status}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ep-lead" className="text-sm font-medium">
                Lead
              </label>
              <select
                id="ep-lead"
                name="leadId"
                defaultValue={project.leadId ?? ""}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
              >
                <option value="">No lead</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ep-start" className="text-sm font-medium">
                Start date
              </label>
              <Input
                id="ep-start"
                name="startDate"
                type="date"
                defaultValue={project.startDate ?? ""}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ep-target" className="text-sm font-medium">
                Target date
              </label>
              <Input
                id="ep-target"
                name="targetDate"
                type="date"
                defaultValue={project.targetDate ?? ""}
              />
            </div>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
