"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";

import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  type CreateWorkspaceValues,
  createWorkspaceSchema,
} from "@/features/workspace/schemas";
import { organization } from "@/lib/auth-client";
import { site } from "@/lib/site";

export function CreateWorkspaceForm() {
  const router = useRouter();
  const form = useForm<CreateWorkspaceValues>({
    resolver: zodResolver(createWorkspaceSchema),
    defaultValues: { name: "", slug: "" },
  });

  async function onSubmit(values: CreateWorkspaceValues) {
    const { data, error } = await organization.create({
      name: values.name,
      slug: values.slug,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "Could not create the workspace.",
      });
      return;
    }
    router.push(
      `/${data?.slug ?? values.slug}` as Parameters<typeof router.push>[0],
    );
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>
          <h1 className="text-xl">Create your workspace</h1>
        </CardTitle>
        <CardDescription>
          A workspace is where your team plans and executes work in {site.name}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup>
            <Controller
              control={form.control}
              name="name"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Workspace name</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                    placeholder="Acme Inc."
                    autoComplete="organization"
                    required
                    onBlur={() => {
                      field.onBlur();
                      // Slug mirrors the name until the user edits it
                      // manually — derivation is a convenience, not a lock.
                      if (!form.getValues("slug")) {
                        form.setValue(
                          "slug",
                          field.value
                            .toLowerCase()
                            .replace(/[^a-z0-9]+/g, "-")
                            .replace(/^-+|-+$/g, ""),
                          { shouldValidate: false },
                        );
                      }
                    }}
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : null}
                </Field>
              )}
            />
            <Controller
              control={form.control}
              name="slug"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Workspace URL</FieldLabel>
                  <Input
                    {...field}
                    id={field.name}
                    aria-invalid={fieldState.invalid}
                    placeholder="acme"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                  />
                  {fieldState.invalid ? (
                    <FieldError errors={[fieldState.error]} />
                  ) : (
                    <FieldDescription>
                      {typeof window !== "undefined"
                        ? `${window.location.host}/${field.value || "acme"}`
                        : `/${field.value || "acme"}`}
                    </FieldDescription>
                  )}
                </Field>
              )}
            />
            {form.formState.errors.root ? (
              <FieldError errors={[form.formState.errors.root]} />
            ) : null}
            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? "Creating workspace…"
                : "Create workspace"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
