"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/shadcn-ui/button";
import { Field, FieldError, FieldLabel } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import {
  type InviteMemberValues,
  inviteMemberSchema,
} from "@/features/workspace/schemas";
import { organization } from "@/lib/auth-client";

export function InviteMemberForm({
  organizationId,
  teams,
}: {
  organizationId: string;
  teams: { id: string; name: string }[];
}) {
  const router = useRouter();
  const form = useForm<InviteMemberValues>({
    resolver: zodResolver(inviteMemberSchema),
    // teams arrive ordered by createdAt, so the first is the workspace's
    // default team — the right place for a new teammate to land.
    defaultValues: { email: "", role: "member", teamId: teams[0]?.id },
  });

  async function onSubmit(values: InviteMemberValues) {
    const { error } = await organization.inviteMember({
      email: values.email,
      role: values.role,
      organizationId,
      ...(values.teamId ? { teamId: values.teamId } : {}),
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
    <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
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
        {teams.length > 0 ? (
          <Controller
            control={form.control}
            name="teamId"
            render={({ field, fieldState }) => (
              <Field
                data-invalid={fieldState.invalid}
                className="flex-1 sm:w-36 sm:flex-none"
              >
                <FieldLabel className="sr-only">Team</FieldLabel>
                <Select
                  items={teams.map((team) => ({
                    label: team.name,
                    value: team.id,
                  }))}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    aria-label="Team"
                    aria-invalid={fieldState.invalid}
                    className="w-full"
                  >
                    <SelectValue placeholder="Team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {fieldState.invalid ? (
                  <FieldError errors={[fieldState.error]} />
                ) : null}
              </Field>
            )}
          />
        ) : null}
        <Button
          type="submit"
          disabled={form.formState.isSubmitting}
          className="sm:self-start"
        >
          {form.formState.isSubmitting ? "Inviting…" : "Invite"}
        </Button>
      </div>
      {form.formState.errors.root ? (
        <FieldError errors={[form.formState.errors.root]} className="mt-2" />
      ) : null}
    </form>
  );
}
