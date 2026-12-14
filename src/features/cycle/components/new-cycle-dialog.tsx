"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { createCycleAction } from "@/app/(workspace)/[workspaceSlug]/teams/[teamKey]/cycles/actions";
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
import { Input } from "@/components/shadcn-ui/input";
import {
  type CreateCycleValues,
  createCycleSchema,
} from "@/features/cycle/schemas";
import { actionSubmit } from "@/lib/action-submit";

export function NewCycleDialog({
  workspaceSlug,
  teamId,
}: {
  workspaceSlug: string;
  teamId: string;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<CreateCycleValues>({
    resolver: zodResolver(createCycleSchema),
    defaultValues: { teamId, name: "", startsOn: "", endsOn: "" },
  });
  const onSubmit = actionSubmit(
    form,
    (values) => createCycleAction(workspaceSlug, values),
    { onSuccess: () => setOpen(false) },
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button size="sm">
            <Plus aria-hidden className="size-4" />
            New cycle
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New cycle</DialogTitle>
          <DialogDescription>
            A timebox for the team's work. It starts as upcoming — nothing
            activates on its own.
          </DialogDescription>
        </DialogHeader>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FormField control={form.control} name="name" label="Name (optional)">
            {(props) => (
              <Input
                {...props}
                placeholder='e.g. "Sprint" — defaults to "Cycle N"'
                autoComplete="off"
              />
            )}
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField control={form.control} name="startsOn" label="Starts">
              {(props) => <Input {...props} type="date" />}
            </FormField>
            <FormField control={form.control} name="endsOn" label="Ends">
              {(props) => <Input {...props} type="date" />}
            </FormField>
          </div>
          {form.formState.errors.root ? (
            <p role="alert" className="text-sm text-destructive">
              {form.formState.errors.root.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Creating…" : "Create cycle"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
