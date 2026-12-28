"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { BookmarkPlus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { saveViewAction } from "@/app/(workspace)/[workspaceSlug]/issues/actions";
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
import { FieldError } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import { actionSubmit } from "@/lib/action-submit";

const schema = z.object({
  name: z.string().trim().min(1, "A view needs a name.").max(60),
});
type Values = z.infer<typeof schema>;

// Rendered only when the current filter state actually differs from the
// default — saving the unfiltered view would be a dead artifact, and the
// honest UI simply does not offer it.
export function SaveViewButton({
  workspaceSlug,
  teamId,
  currentQuery,
}: {
  workspaceSlug: string;
  teamId: string;
  currentQuery: string;
}) {
  const [open, setOpen] = useState(false);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "" },
  });
  const onSubmit = actionSubmit(
    form,
    (values) =>
      saveViewAction(workspaceSlug, {
        teamId,
        name: values.name,
        query: currentQuery,
      }),
    { onSuccess: () => setOpen(false) },
  );

  return (
    <>
      <Button
        size="sm"
        variant="ghost"
        className="h-7 gap-1.5 px-2 text-xs"
        onClick={() => setOpen(true)}
      >
        <BookmarkPlus aria-hidden className="size-3.5" />
        Save as view
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Save as view</DialogTitle>
            <DialogDescription>
              Everyone in the team can use it — views are shared, not personal.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={form.handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
          >
            <FormField control={form.control} name="name" label="View name">
              {(field) => (
                <Input
                  {...field}
                  placeholder="QA backlog, Urgent this week…"
                  autoFocus
                />
              )}
            </FormField>
            {form.formState.errors.root ? (
              <FieldError errors={[form.formState.errors.root]} />
            ) : null}
            <DialogFooter>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? "Saving…" : "Save view"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
