"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { updateProjectAction } from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { FormField } from "@/components/form-field";
import { IconColorPicker } from "@/components/icon-color-picker";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { FieldError } from "@/components/shadcn-ui/field";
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
  type EditProjectValues,
  editProjectSchema,
} from "@/features/project/schemas";
import { actionSubmit } from "@/lib/action-submit";
import { defaultEntityIdentity } from "@/lib/entity-icon";
import { PROJECT_STATUS_OPTIONS, PROJECT_STATUSES } from "@/lib/project-status";

// Edit-everything in one dialog — the lifecycle fields the create dialog
// never asked for. Server truth is revalidated on submit; this dialog owns
// only draft state. Date inputs are plain date types: yyyy-mm-dd end to
// end, no timezone arithmetic anywhere, matching the schema's design.
type Project = {
  id: string;
  name: string;
  description: string | null;
  icon: string | null;
  color: string | null;
  status: (typeof PROJECT_STATUSES)[number]["value"];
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
  const form = useForm<EditProjectValues>({
    resolver: zodResolver(editProjectSchema),
    defaultValues: {
      name: project.name,
      description: project.description ?? "",
      icon: project.icon as EditProjectValues["icon"],
      color: project.color as EditProjectValues["color"],
      status: project.status,
      leadId: project.leadId ?? "",
      startDate: project.startDate ?? "",
      targetDate: project.targetDate ?? "",
    },
  });
  const onSubmit = actionSubmit(
    form,
    (values) =>
      updateProjectAction(workspaceSlug, {
        projectId: project.id,
        name: values.name,
        description: values.description || null,
        icon: values.icon ?? null,
        color: values.color ?? null,
        status: values.status,
        leadId: values.leadId || null,
        startDate: values.startDate || null,
        targetDate: values.targetDate || null,
      }),
    { onSuccess: () => setOpen(false), keepValuesOnSuccess: true },
  );

  const memberItems = [
    { value: "", label: "No lead" },
    ...members.map((member) => ({ value: member.id, label: member.name })),
  ];

  // Identity starts unset and the tile previews the name-derived suggestion;
  // the first manual pick freezes BOTH halves so the other stops drifting
  // with the name — one choice never silently rewrites the other later.
  const watchedName = form.watch("name");
  const pickedIcon = form.watch("icon");
  const pickedColor = form.watch("color");
  const identity =
    pickedIcon && pickedColor
      ? { icon: pickedIcon, color: pickedColor }
      : defaultEntityIdentity(watchedName ?? "");

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) {
          // Re-seed draft state from server truth on every open — a
          // cancelled edit must never haunt the next one.
          form.reset({
            name: project.name,
            description: project.description ?? "",
            icon: project.icon as EditProjectValues["icon"],
            color: project.color as EditProjectValues["color"],
            status: project.status,
            leadId: project.leadId ?? "",
            startDate: project.startDate ?? "",
            targetDate: project.targetDate ?? "",
          });
        }
        setOpen(next);
      }}
    >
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
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField control={form.control} name="name" label="Name">
            {(field) => (
              <div className="flex items-center gap-2">
                <IconColorPicker
                  icon={identity.icon}
                  color={identity.color}
                  name={watchedName || "?"}
                  onChange={(next) => {
                    form.setValue("icon", next.icon, { shouldDirty: true });
                    form.setValue("color", next.color, { shouldDirty: true });
                  }}
                />
                <Input {...field} className="flex-1" />
              </div>
            )}
          </FormField>
          <FormField
            control={form.control}
            name="description"
            label="Description"
          >
            {(field) => <Textarea {...field} rows={3} />}
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField control={form.control} name="status" label="Status">
              {(field) => (
                <Select
                  items={PROJECT_STATUS_OPTIONS}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value)}
                >
                  <SelectTrigger
                    id={field.id}
                    aria-invalid={field["aria-invalid"]}
                    aria-describedby={field["aria-describedby"]}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECT_STATUSES.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField control={form.control} name="leadId" label="Lead">
              {(field) => (
                <Select
                  items={memberItems}
                  value={field.value}
                  onValueChange={(value) => field.onChange(value)}
                >
                  <SelectTrigger
                    id={field.id}
                    aria-invalid={field["aria-invalid"]}
                    aria-describedby={field["aria-describedby"]}
                    className="w-full"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">No lead</SelectItem>
                    {members.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <FormField
              control={form.control}
              name="startDate"
              label="Start date"
            >
              {(field) => <Input {...field} type="date" />}
            </FormField>
            <FormField
              control={form.control}
              name="targetDate"
              label="Target date"
            >
              {(field) => <Input {...field} type="date" />}
            </FormField>
          </div>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
