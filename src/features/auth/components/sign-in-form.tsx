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
import { EmailField } from "@/features/auth/components/email-field";
import { OAuthButtons } from "@/features/auth/components/oauth-buttons";
import { PasswordInput } from "@/features/auth/components/password-input";
import { type SignInValues, signInSchema } from "@/features/auth/schemas";
import { authPathWithCallback } from "@/lib/auth-callback";
import { signIn } from "@/lib/auth-client";

export function SignInForm({ callbackPath }: { callbackPath: string }) {
  const router = useRouter();
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInValues) {
    const { data, error } = await signIn.email({
      email: values.email,
      password: values.password,
      callbackURL: `${window.location.origin}${callbackPath}`,
    });
    if (error) {
      form.setError("root", {
        message: error.message ?? "Invalid email or password.",
      });
      return;
    }
    if (data && "twoFactorRedirect" in data && data.twoFactorRedirect) {
      // twoFactorClient stores the callback path and performs the full-page
      // navigation to /two-factor.
      return;
    }
    router.push(callbackPath as Parameters<typeof router.push>[0]);
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">
          <h1>Welcome back</h1>
        </CardTitle>
        <CardDescription>Sign in to continue to your workspace</CardDescription>
      </CardHeader>
      <CardContent>
        <OAuthButtons callbackPath={callbackPath} />
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            <EmailField control={form.control} label="Work email" />
            <FormField
              control={form.control}
              name="password"
              label="Password"
              labelAside={
                <Link
                  href="/forgot-password"
                  className="text-xs font-medium text-primary underline-offset-4 hover:underline"
                >
                  Forgot password?
                </Link>
              }
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="current-password" />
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
              {form.formState.isSubmitting ? "Signing in…" : "Sign in"}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
      <CardFooter className="justify-center">
        <p className="text-sm text-muted-foreground">
          Don&apos;t have an account?{" "}
          <Link
            href={authPathWithCallback("/sign-up", callbackPath)}
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
