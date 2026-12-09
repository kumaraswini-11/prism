"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState } from "react";
import { Controller, useForm } from "react-hook-form";

import { createTeamAction } from "@/app/(workspace)/[workspaceSlug]/teams/actions";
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
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  type CreateTeamValues,
  createTeamSchema,
} from "@/features/team/schemas";

// Wraps whatever trigger the caller supplies — the sidebar's group action
// in practice — so the trigger stays honest to its context while the
// dialog is defined once.
export function CreateTeamDialog({
  workspaceSlug,
  trigger,
}: {
  workspaceSlug: string;
  trigger: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<CreateTeamValues>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: "" },
  });

  async function onSubmit(values: CreateTeamValues) {
    const result = await createTeamAction(workspaceSlug, values);
    if ("error" in result) {
      form.setError("root", { message: result.error });
      return;
    }
    form.reset();
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger as React.ReactElement} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a team</DialogTitle>
          <DialogDescription>
            Teams own issues and their workflow. The issue key — like ENG — is
            derived from the name.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid || undefined}>
                  <FieldLabel htmlFor="team-name">Team name</FieldLabel>
                  <Input
                    {...field}
                    id="team-name"
                    placeholder="Engineering"
                    aria-invalid={fieldState.invalid}
                    autoFocus
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : null}
                </Field>
              )}
            />
          </FieldGroup>
          {form.formState.errors.root ? (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating…" : "Create team"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
