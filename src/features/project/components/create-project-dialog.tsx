"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { createProjectAction } from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { FormField } from "@/components/form-field";
import { IconColorPicker } from "@/components/icon-color-picker";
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
import { FieldError } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import { Textarea } from "@/components/shadcn-ui/textarea";
import {
  type CreateProjectValues,
  createProjectSchema,
} from "@/features/project/schemas";
import { useEntityIdentityPicker } from "@/hooks/use-entity-identity-picker";
import { actionSubmit } from "@/lib/action-submit";

export function CreateProjectDialog({
  workspaceSlug,
  open: controlledOpen,
  onOpenChange,
}: {
  workspaceSlug: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const form = useForm<CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { name: "", description: "", targetDate: "" },
  });

  const { watchedName, identity, onIdentityChange } =
    useEntityIdentityPicker(form);

  const onSubmit = actionSubmit(
    form,
    (values) => createProjectAction(workspaceSlug, values),
    { onSuccess: () => setOpen(false) },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {controlledOpen === undefined ? (
        <DialogTrigger
          render={
            <Button size="sm" variant="outline">
              <Plus aria-hidden />
              New project
            </Button>
          }
        />
      ) : null}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>New project</DialogTitle>
          <DialogDescription>
            Projects group issues across teams around one outcome.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField
            control={form.control}
            name="name"
            label="Project name"
            labelSrOnly
          >
            {(field) => (
              <div className="flex items-center gap-2">
                <IconColorPicker
                  icon={identity.icon}
                  color={identity.color}
                  name={watchedName || "?"}
                  onChange={onIdentityChange}
                />
                <Input
                  {...field}
                  placeholder="Project name"
                  autoFocus
                  className="flex-1"
                />
              </div>
            )}
          </FormField>
          <Controller
            name="description"
            control={form.control}
            render={({ field }) => (
              <Textarea
                {...field}
                placeholder="What does this project achieve?"
                aria-label="Project description"
                rows={3}
              />
            )}
          />
          <Controller
            name="targetDate"
            control={form.control}
            render={({ field }) => (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted-foreground">
                  Target date
                </span>
                <Input
                  {...field}
                  type="date"
                  className="h-8 w-40"
                  aria-label="Target date"
                />
              </div>
            )}
          />
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating…" : "Create project"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
