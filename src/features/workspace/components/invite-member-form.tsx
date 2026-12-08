"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/shadcn-ui/button";
import { Field, FieldError, FieldLabel } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  type InviteMemberValues,
  inviteMemberSchema,
} from "@/features/workspace/schemas";
import { organization } from "@/lib/auth-client";

export function InviteMemberForm({
  organizationId,
}: {
  organizationId: string;
}) {
  const router = useRouter();
  const form = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "", role: "member" },
  });

  async function onSubmit(values: InviteMemberValues) {
    const { error } = await organization.inviteMember({
      email: values.email,
      role: values.role,
      organizationId,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "Could not send the invitation.",
      });
      return;
    }
    form.reset();
    router.refresh();
  }

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex items-start gap-2"
    >
      <Controller
        control={form.control}
        name="email"
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="flex-1">
            <FieldLabel htmlFor={field.name} className="sr-only">
              Email address
            </FieldLabel>
            <Input
              {...field}
              id={field.name}
              type="email"
              aria-invalid={fieldState.invalid}
              placeholder="teammate@company.com"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              inputMode="email"
              required
            />
            {fieldState.invalid ? (
              <FieldError errors={[fieldState.error]} />
            ) : null}
          </Field>
        )}
      />
      <Button type="submit" disabled={form.formState.isSubmitting}>
        {form.formState.isSubmitting ? "Inviting…" : "Invite"}
      </Button>
      {form.formState.errors.root ? (
        <FieldError errors={[form.formState.errors.root]} />
      ) : null}
    </form>
  );
}
