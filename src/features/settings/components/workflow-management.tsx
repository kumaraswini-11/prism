"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp } from "lucide-react";
import { type ReactElement, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import {
  deleteWorkflowStateAction,
  moveWorkflowStateAction,
  saveWorkflowStateAction,
  setDefaultWorkflowStateAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/teams/actions";
import { FormField } from "@/components/form-field";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { InlineDeleteConfirmation } from "@/features/settings/components/inline-delete-confirmation";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import { workflowStateSchema } from "@/features/settings/schemas";
import { actionSubmit } from "@/lib/action-submit";
import { CONFIGURABLE_WORKFLOW_CATEGORIES } from "@/lib/workflow-categories";

type StateRow = {
  id: string;
  teamId: string;
  name: string;
  color: string;
  category: string;
  isDefault: boolean;
};
type Values = z.infer<typeof workflowStateSchema>;

export function WorkflowStateFormDialog({
  slug,
  teamId,
  state,
  trigger,
}: {
  slug: string;
  teamId: string;
  state?: StateRow;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(workflowStateSchema),
    defaultValues: state
      ? {
          stateId: state.id,
          teamId,
          name: state.name,
          color: state.color,
          category: state.category as Values["category"],
        }
      : { teamId, name: "", color: "#6b7280", category: "unstarted" },
  });
  const onSubmit = actionSubmit(
    form,
    (values) => saveWorkflowStateAction(slug, values),
    { onSuccess: () => setOpen(false), keepValuesOnSuccess: Boolean(state) },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {state ? `Edit ${state.name}` : "Add workflow state"}
          </DialogTitle>
          <DialogDescription>
            Categories are fixed. States inside them carry the team's own
            vocabulary.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            {!state ? (
              <FormField
                control={form.control}
                name="category"
                label="Category"
              >
                {(field) => (
                  <Select
                    items={CONFIGURABLE_WORKFLOW_CATEGORIES}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger
                      id={field.id}
                      aria-invalid={field["aria-invalid"]}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONFIGURABLE_WORKFLOW_CATEGORIES.map((category) => (
                        <SelectItem key={category.value} value={category.value}>
                          {category.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
            ) : null}
            <FormField control={form.control} name="name" label="Name">
              {(field) => <Input {...field} autoFocus />}
            </FormField>
            <FormField control={form.control} name="color" label="Color">
              {(field) => (
                <Input {...field} type="color" className="h-10 w-20 p-1" />
              )}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Saving…"
                : state
                  ? "Save state"
                  : "Add state"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function WorkflowStateControls({
  slug,
  state,
  first,
  last,
  categoryCount,
}: {
  slug: string;
  state: StateRow;
  first: boolean;
  last: boolean;
  categoryCount: number;
}) {
  const { error, isPending, run } = useSettingsAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  return (
    <span className="flex flex-wrap items-center justify-end gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${state.name} earlier`}
        disabled={first || isPending}
        onClick={() =>
          run(() => moveWorkflowStateAction(slug, state.teamId, state.id, "up"))
        }
      >
        <ArrowUp className="size-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Move ${state.name} later`}
        disabled={last || isPending}
        onClick={() =>
          run(() =>
            moveWorkflowStateAction(slug, state.teamId, state.id, "down"),
          )
        }
      >
        <ArrowDown className="size-4" />
      </Button>
      {!state.isDefault ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={isPending}
          onClick={() =>
            run(() =>
              setDefaultWorkflowStateAction(slug, state.teamId, state.id),
            )
          }
        >
          Make default
        </Button>
      ) : null}
      <WorkflowStateFormDialog
        slug={slug}
        teamId={state.teamId}
        state={state}
        trigger={
          <Button type="button" variant="ghost" size="sm">
            Edit
          </Button>
        }
      />
      {!state.isDefault && categoryCount > 1 ? (
        <InlineDeleteConfirmation
          confirming={confirmingDelete}
          onConfirmingChange={setConfirmingDelete}
          isPending={isPending}
          onConfirm={() =>
            run(() => deleteWorkflowStateAction(slug, state.teamId, state.id))
          }
        />
      ) : null}
      {error ? (
        <span
          role="alert"
          className="basis-full text-right text-xs text-destructive"
        >
          {error}
        </span>
      ) : null}
    </span>
  );
}
