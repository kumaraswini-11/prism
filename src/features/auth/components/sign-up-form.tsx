"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

import { FormField } from "@/components/form-field";
import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { FieldError, FieldGroup } from "@/components/shadcn-ui/field";
import { AuthInput } from "@/features/auth/components/auth-input";
import { EmailField } from "@/features/auth/components/email-field";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";
import { PasswordInput } from "@/features/auth/components/password-input";
import { type SignUpValues, signUpSchema } from "@/features/auth/schemas";
import { authPathWithCallback } from "@/lib/auth-callback";
import { signUp } from "@/lib/auth-client";
import { site } from "@/lib/site";

export function SignUpForm({ callbackPath }: { callbackPath: string }) {
  const router = useRouter();
  const acceptingInvitation = callbackPath.startsWith("/accept-invitation/");
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignUpValues) {
    const { error } = await signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
      callbackURL: `${window.location.origin}${callbackPath}`,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "Could not create your account.",
      });
      return;
    }
    router.push(callbackPath as Parameters<typeof router.push>[0]);
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle
          render={
            <h1>
              {acceptingInvitation
                ? "Create your account"
                : "Create your workspace"}
            </h1>
          }
          className="text-xl"
        />
        <CardDescription>
          {acceptingInvitation
            ? "Sign up to accept your workspace invitation"
            : site.tagline}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthButtons callbackPath={callbackPath} />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <FormField control={form.control} name="name" label="Full name">
              {(field) => (
                <AuthInput
                  {...field}
                  type="text"
                  autoComplete="name"
                  required
                  placeholder="Alex Rivera"
                />
              )}
            </FormField>
            <EmailField control={form.control} label="Work email" />
            <FormField
              control={form.control}
              name="password"
              label="Password"
              description="Must be at least 8 characters."
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="new-password" />
              )}
            </FormField>
            {form.formState.errors.root ? (
              <FieldError>{form.formState.errors.root.message}</FieldError>
            ) : null}
            <Button
              type="submit"
              className="w-full"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? "Creating account…"
                : "Create account"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={authPathWithCallback("/sign-in", callbackPath)}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
