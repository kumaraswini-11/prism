"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { ReactElement, ReactNode } from "react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { createTeamAction } from "@/app/(workspace)/[workspaceSlug]/teams/actions";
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
import { FieldError, FieldGroup } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  type CreateTeamValues,
  createTeamSchema,
} from "@/features/team/schemas";
import { actionSubmit } from "@/lib/action-submit";
import { defaultEntityIdentity } from "@/lib/entity-icon";

// Wraps whatever trigger the caller supplies — the sidebar's group action
// in practice — so the trigger stays honest to its context while the
// dialog is defined once.
export function CreateTeamDialog({
  workspaceSlug,
  trigger,
  open: controlledOpen,
  onOpenChange,
}: {
  workspaceSlug: string;
  trigger?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = onOpenChange ?? setInternalOpen;
  const form = useForm<CreateTeamValues>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: "" },
  });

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

  const onSubmit = actionSubmit(
    form,
    (values) => createTeamAction(workspaceSlug, values),
    { onSuccess: () => setOpen(false) },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? <DialogTrigger render={trigger as ReactElement} /> : null}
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
            <FormField control={form.control} name="name" label="Team name">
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
                  <Input
                    {...field}
                    placeholder="Engineering"
                    autoFocus
                    className="flex-1"
                  />
                </div>
              )}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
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
