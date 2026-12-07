"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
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
import { PasswordInput } from "@/features/auth/components/password-input";
import {
  type ResetPasswordValues,
  resetPasswordSchema,
} from "@/features/auth/schemas";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm({ token }: { token: string | undefined }) {
  const [done, setDone] = useState(false);
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordValues) {
    const { error } = await authClient.resetPassword({
      newPassword: values.password,
      token,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "This reset link is invalid or has expired.",
      });
      return;
    }
    setDone(true);
  }

  if (!token) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            <h1>Invalid reset link</h1>
          </CardTitle>
          <CardDescription>
            This link is missing its token. Request a fresh reset link to
            continue.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Request a new link
          </Link>
        </CardFooter>
      </Card>
    );
  }

  if (done) {
    return (
      <Card className="w-full max-w-sm">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">
            <h1>Password updated</h1>
          </CardTitle>
          <CardDescription>
            Your password has been reset. Sign in with your new password to
            continue.
          </CardDescription>
        </CardHeader>
        <CardFooter className="justify-center">
          <Link
            href="/sign-in"
            className="text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            Continue to sign in
          </Link>
        </CardFooter>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">
          <h1>Choose a new password</h1>
        </CardTitle>
        <CardDescription>Must be at least 8 characters.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <AuthFormField
              control={form.control}
              name="password"
              label="New password"
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="new-password" />
              )}
            </AuthFormField>
            <AuthFormField
              control={form.control}
              name="confirmPassword"
              label="Confirm password"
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
              {form.formState.isSubmitting ? "Updating…" : "Update password"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
