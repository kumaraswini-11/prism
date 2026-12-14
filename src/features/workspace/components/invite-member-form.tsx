"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/shadcn-ui/button";
import { FieldError } from "@/components/shadcn-ui/field";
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
import { INVITABLE_WORKSPACE_ROLES } from "@/lib/permissions";

const invitableRoleOptions = INVITABLE_WORKSPACE_ROLES.map((role) => ({
  label: role === "admin" ? "Admin" : "Member",
  value: role,
}));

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
      <div className="@container">
        <div className="flex flex-col gap-2 @lg:flex-row @lg:items-start">
          <FormField
            control={form.control}
            name="email"
            label="Email address"
            className="flex-1"
          >
            {(field) => (
              <Input
                {...field}
                type="email"
                placeholder="teammate@company.com"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                inputMode="email"
                required
              />
            )}
          </FormField>
          {teams.length > 0 ? (
            <FormField
              control={form.control}
              name="teamId"
              label="Team"
              className="flex-1 @lg:w-36 @lg:flex-none"
            >
              {(field) => (
                <Select
                  items={teams.map((team) => ({
                    label: team.name,
                    value: team.id,
                  }))}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger
                    id={field.id}
                    aria-invalid={field["aria-invalid"]}
                    aria-describedby={field["aria-describedby"]}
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
              )}
            </FormField>
          ) : null}
          <FormField
            control={form.control}
            name="role"
            label="Role"
            className="flex-1 @lg:w-32 @lg:flex-none"
          >
            {(field) => (
              <Select
                items={invitableRoleOptions}
                value={field.value}
                onValueChange={field.onChange}
              >
                <SelectTrigger
                  id={field.id}
                  aria-invalid={field["aria-invalid"]}
                  aria-describedby={field["aria-describedby"]}
                  className="w-full"
                >
                  <SelectValue placeholder="Role" />
                </SelectTrigger>
                <SelectContent>
                  {invitableRoleOptions.map((role) => (
                    <SelectItem key={role.value} value={role.value}>
                      {role.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="@lg:mt-7"
          >
            {form.formState.isSubmitting ? "Inviting…" : "Invite"}
          </Button>
        </div>
      </div>
      {form.formState.errors.root ? (
        <FieldError errors={[form.formState.errors.root]} className="mt-2" />
      ) : null}
    </form>
  );
}
