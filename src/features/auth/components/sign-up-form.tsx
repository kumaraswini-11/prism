"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";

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
import { AuthFormField } from "@/features/auth/components/auth-form-field";
import { AuthInput } from "@/features/auth/components/auth-input";
import { EmailField } from "@/features/auth/components/email-field";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";
import { PasswordInput } from "@/features/auth/components/password-input";
import { type SignUpValues, signUpSchema } from "@/features/auth/schemas";
import { signUp } from "@/lib/auth-client";
import { site } from "@/lib/site";

export function SignUpForm() {
  const router = useRouter();
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  async function onSubmit(values: SignUpValues) {
    const { error } = await signUp.email({
      name: values.name,
      email: values.email,
      password: values.password,
      callbackURL: `${window.location.origin}/`,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "Could not create your account.",
      });
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">
          <h1>Create your workspace</h1>
        </CardTitle>
        <CardDescription>{site.tagline}</CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthButtons />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <AuthFormField control={form.control} name="name" label="Full name">
              {(field) => (
                <AuthInput
                  {...field}
                  type="text"
                  autoComplete="name"
                  required
                  placeholder="Alex Rivera"
                />
              )}
            </AuthFormField>
            <EmailField control={form.control} label="Work email" />
            <AuthFormField
              control={form.control}
              name="password"
              label="Password"
              description="Must be at least 8 characters."
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="new-password" />
              )}
            </AuthFormField>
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
            href="/sign-in"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
