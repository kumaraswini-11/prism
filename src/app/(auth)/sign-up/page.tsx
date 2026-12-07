import type { Metadata } from "next";

import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create your Prism workspace account.",
};

export default function SignUpPage() {
  return (
    <>
      <SignUpForm />
      <p className="max-w-xs text-center text-11 text-muted-foreground">
        By continuing, you agree to {site.name}&apos;s terms of service and
        privacy policy.
      </p>
    </>
  );
}
