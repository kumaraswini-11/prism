"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { FieldError, FieldGroup } from "@/components/shadcn-ui/field";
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

  function deriveSlug(name: string) {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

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
        <CardTitle
          render={<h1>Create your workspace</h1>}
          className="text-xl"
        />
        <CardDescription>
          A workspace is where your team plans and executes work in {site.name}.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            if (!form.getValues("slug") && form.getValues("name")) {
              form.setValue("slug", deriveSlug(form.getValues("name")), {
                shouldValidate: false,
              });
            }
            void form.handleSubmit(onSubmit)(event);
          }}
        >
          <FieldGroup>
            <FormField
              control={form.control}
              name="name"
              label="Workspace name"
            >
              {(field) => (
                <Input
                  {...field}
                  placeholder="Acme Inc."
                  autoComplete="organization"
                  required
                  onBlur={() => {
                    field.onBlur();
                    // Slug mirrors the name until the user edits it
                    // manually — derivation is a convenience, not a lock.
                    if (!form.getValues("slug")) {
                      form.setValue("slug", deriveSlug(field.value), {
                        shouldValidate: false,
                      });
                    }
                  }}
                />
              )}
            </FormField>
            <FormField
              control={form.control}
              name="slug"
              label="Workspace URL"
              description={
                <>
                  The workspace&apos;s permanent URL: /
                  {form.watch("slug") || "acme"}
                </>
              }
            >
              {(field) => (
                <Input
                  {...field}
                  placeholder="acme"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
              )}
            </FormField>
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
