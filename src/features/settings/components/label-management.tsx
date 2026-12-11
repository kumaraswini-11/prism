"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactElement, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import {
  deleteLabelAction,
  saveLabelAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/labels/actions";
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
  Item,
  ItemActions,
  ItemContent,
  ItemTitle,
} from "@/components/shadcn-ui/item";
import { LabelBadge } from "@/features/label/components/label-badge";
import { InlineDeleteConfirmation } from "@/features/settings/components/inline-delete-confirmation";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import { labelSchema } from "@/features/settings/schemas";
import { actionSubmit } from "@/lib/action-submit";

type LabelRow = {
  id: string;
  teamId: string | null;
  name: string;
  color: string;
  usageCount: number;
};
type Values = z.infer<typeof labelSchema>;

// Label creation happens in the owning context. Scope is therefore fixed by
// the caller rather than chosen from a dropdown: workspace labels come from
// workspace settings; team labels come from that team's settings.
export function LabelFormDialog({
  slug,
  teamId = null,
  label,
  trigger,
}: {
  slug: string;
  teamId?: string | null;
  label?: LabelRow;
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const scopeTeamId = label ? label.teamId : teamId;
  const form = useForm<Values>({
    resolver: zodResolver(labelSchema),
    defaultValues: label
      ? {
          labelId: label.id,
          teamId: label.teamId,
          name: label.name,
          color: label.color,
        }
      : { teamId: scopeTeamId, name: "", color: "#6b7280" },
  });
  const onSubmit = actionSubmit(
    form,
    (values) => saveLabelAction(slug, values),
    { onSuccess: () => setOpen(false), keepValuesOnSuccess: Boolean(label) },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label ? "Edit label" : "Create label"}</DialogTitle>
          <DialogDescription>
            {scopeTeamId
              ? "This label is available only to issues in this team."
              : "Workspace labels are available to every team."}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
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
                : label
                  ? "Save label"
                  : "Create label"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LabelRowActions({
  slug,
  label,
  canUpdate,
  canDelete,
}: {
  slug: string;
  label: LabelRow;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const { error, isPending, run } = useSettingsAction();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  if (!canUpdate && !canDelete) return null;
  return (
    <span className="flex items-center gap-1">
      {canUpdate ? (
        <LabelFormDialog
          slug={slug}
          label={label}
          trigger={
            <Button type="button" variant="ghost" size="sm">
              Edit
            </Button>
          }
        />
      ) : null}
      {canDelete ? (
        <InlineDeleteConfirmation
          confirming={confirmingDelete}
          onConfirmingChange={setConfirmingDelete}
          isPending={isPending}
          onConfirm={() =>
            run(
              () => deleteLabelAction(slug, label.id),
              () => setConfirmingDelete(false),
            )
          }
        />
      ) : null}
      {error ? (
        <span role="alert" className="text-xs text-destructive">
          {error}
        </span>
      ) : null}
    </span>
  );
}

export function LabelSettingsRow({
  slug,
  label,
  canUpdate,
  canDelete,
}: {
  slug: string;
  label: LabelRow;
  canUpdate: boolean;
  canDelete: boolean;
}) {
  const usageLabel = `${label.usageCount.toLocaleString("en-US")} ${
    label.usageCount === 1 ? "issue" : "issues"
  }`;
  return (
    <Item
      size="xs"
      className="rounded-none border-x-0 border-t-0 border-b py-1.5 last:border-b-0"
    >
      <ItemContent>
        <ItemTitle>
          <LabelBadge name={label.name} color={label.color} />
        </ItemTitle>
      </ItemContent>
      <span className="w-20 shrink-0 text-right text-xs text-muted-foreground tabular-nums">
        {usageLabel}
      </span>
      <ItemActions>
        <LabelRowActions
          slug={slug}
          label={label}
          canUpdate={canUpdate}
          canDelete={canDelete}
        />
      </ItemActions>
    </Item>
  );
}
