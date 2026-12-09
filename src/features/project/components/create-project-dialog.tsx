"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { createProjectAction } from "@/app/(workspace)/[workspaceSlug]/projects/actions";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import { Textarea } from "@/components/shadcn-ui/textarea";
import {
  type CreateProjectValues,
  createProjectSchema,
} from "@/features/project/schemas";

export function CreateProjectDialog({
  workspaceSlug,
}: {
  workspaceSlug: string;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<CreateProjectValues>({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { name: "", description: "", targetDate: "" },
  });

  async function onSubmit(values: CreateProjectValues) {
    const result = await createProjectAction(workspaceSlug, values);
    if ("error" in result) {
      form.setError("root", { message: result.error });
      return;
    }
    form.reset();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm" variant="outline">
            <Plus aria-hidden />
            New project
          </Button>
        }
      />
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
          <Controller
            name="name"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid || undefined}>
                <FieldLabel htmlFor="project-name" className="sr-only">
                  Project name
                </FieldLabel>
                <Input
                  {...field}
                  id="project-name"
                  placeholder="Project name"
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
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating…" : "Create project"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
