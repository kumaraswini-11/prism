"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import {
  deleteWorkspaceAction,
  leaveWorkspaceAction,
  updateWorkspaceAction,
} from "@/app/(workspace)/[workspaceSlug]/settings/general/actions";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import { FieldError, FieldGroup } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import { updateWorkspaceSchema } from "@/features/settings/schemas";
import { actionSubmit } from "@/lib/action-submit";

export function WorkspaceGeneralForm({
  slug,
  defaultValues,
}: {
  slug: string;
  defaultValues: z.infer<typeof updateWorkspaceSchema>;
}) {
  const router = useRouter();
  const form = useForm<z.infer<typeof updateWorkspaceSchema>>({
    resolver: zodResolver(updateWorkspaceSchema),
    defaultValues,
  });
  const onSubmit = actionSubmit(
    form,
    async (values) => {
      const result = await updateWorkspaceAction(slug, values);
      if ("ok" in result && result.slug !== slug) {
        router.push(`/${result.slug}/settings/general` as Route);
        router.refresh();
      }
      return result;
    },
    { keepValuesOnSuccess: true },
  );
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-4"
    >
      <FieldGroup>
        <FormField control={form.control} name="name" label="Workspace name">
          {(field) => <Input {...field} />}
        </FormField>
        <FormField
          control={form.control}
          name="slug"
          label="Workspace URL slug"
          description="Changing this changes every workspace link immediately. Existing external bookmarks will not follow you."
        >
          {(field) => <Input {...field} />}
        </FormField>
      </FieldGroup>
      {form.formState.errors.root ? (
        <FieldError errors={[form.formState.errors.root]} />
      ) : null}
      <div>
        <Button
          type="submit"
          disabled={form.formState.isSubmitting || !form.formState.isDirty}
        >
          {form.formState.isSubmitting ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </form>
  );
}

function useDangerAction() {
  const router = useRouter();
  return useSettingsAction({
    refreshOnSuccess: false,
    onSuccess: () => {
      router.push("/");
      router.refresh();
    },
  });
}

export function LeaveWorkspaceControl({
  slug,
  workspaceName,
}: {
  slug: string;
  workspaceName: string;
}) {
  const { error, isPending, run } = useDangerAction();
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        disabled={isPending}
        onClick={() => setConfirming(true)}
      >
        Leave workspace
      </Button>
      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Leave {workspaceName}?</DialogTitle>
            <DialogDescription>
              You will lose access to this workspace immediately. Someone must
              invite you again before you can return.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setConfirming(false)}
            >
              Stay in workspace
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending}
              onClick={() => run(() => leaveWorkspaceAction(slug))}
            >
              {isPending ? "Leaving…" : "Leave workspace"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function DeleteWorkspaceControl({
  slug,
  workspaceName,
}: {
  slug: string;
  workspaceName: string;
}) {
  const { error, isPending, run } = useDangerAction();
  const [open, setOpen] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const inputId = useId();
  const matches = confirmation === workspaceName;

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next) setConfirmation("");
  }

  function submitDelete() {
    if (!matches || isPending) return;
    run(() => deleteWorkspaceAction(slug, confirmation));
  }

  return (
    <>
      <Button
        type="button"
        variant="destructive"
        disabled={isPending}
        onClick={() => changeOpen(true)}
      >
        Delete workspace
      </Button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete {workspaceName}?</DialogTitle>
            <DialogDescription>
              This permanently deletes the workspace, including its teams,
              issues, cycles, projects, labels, and history. This action cannot
              be undone.
            </DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              submitDelete();
            }}
          >
            <label htmlFor={inputId} className="flex flex-col gap-2 text-sm">
              <span>
                Type <strong>{workspaceName}</strong> to confirm deletion
              </span>
              <Input
                id={inputId}
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                autoFocus
              />
            </label>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={isPending}
                onClick={() => changeOpen(false)}
              >
                Keep workspace
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={!matches || isPending}
              >
                {isPending ? "Deleting…" : "Delete workspace"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
