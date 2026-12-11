"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { type ReactElement, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import {
  renameTeamAction,
  updateTeamKeyAction,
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
import { teamKeySchema, teamNameSchema } from "@/features/settings/schemas";
import { actionSubmit } from "@/lib/action-submit";

export function RenameTeamDialog({
  slug,
  team,
  trigger,
}: {
  slug: string;
  team: { id: string; name: string };
  trigger: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<z.infer<typeof teamNameSchema>>({
    resolver: zodResolver(teamNameSchema),
    defaultValues: { teamId: team.id, name: team.name },
  });
  const onSubmit = actionSubmit(
    form,
    (values) => renameTeamAction(slug, values),
    { onSuccess: () => setOpen(false), keepValuesOnSuccess: true },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Rename team</DialogTitle>
          <DialogDescription>
            The display name changes immediately. The issue key is managed
            separately.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <FormField control={form.control} name="name" label="Team name">
              {(field) => <Input {...field} autoFocus />}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Save name
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TeamKeyDialog({
  slug,
  team,
  trigger,
}: {
  slug: string;
  team: { id: string; key: string };
  trigger: ReactElement;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const form = useForm<z.infer<typeof teamKeySchema>>({
    resolver: zodResolver(teamKeySchema),
    defaultValues: { teamId: team.id, key: team.key },
  });
  const onSubmit = actionSubmit(
    form,
    (values) => updateTeamKeyAction(slug, values),
    {
      onSuccess: () => {
        setOpen(false);
        // The settings route is keyed by the editable key. After the key is
        // renamed, navigate rather than refreshing a URL for the old object.
        router.push(
          `/${slug}/settings/teams/${form.getValues().key.trim().toUpperCase()}` as Parameters<
            typeof router.push
          >[0],
        );
      },
      keepValuesOnSuccess: true,
    },
  );
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change issue key</DialogTitle>
          <DialogDescription>
            Identifiers are computed at read time, never stored — existing
            issues and history immediately use the new key. Links containing the
            old key will stop resolving.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <FormField
              control={form.control}
              name="key"
              label="Issue key"
              description="1–7 letters or numbers, starting with a letter. Unique in this workspace."
            >
              {(field) => <Input {...field} autoFocus className="uppercase" />}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              Save key
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
