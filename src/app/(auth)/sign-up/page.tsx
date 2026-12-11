import type { Metadata } from "next";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { redirectIfAuthenticated } from "@/data/auth";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { sanitizeAuthCallbackPath } from "@/lib/auth-callback";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create your Prism workspace account.",
};

async function SignUpResolver({
  searchParams,
}: {
  searchParams: PageProps<"/sign-up">["searchParams"];
}) {
  await redirectIfAuthenticated();
  const { callbackUrl } = await searchParams;
  const value = Array.isArray(callbackUrl) ? callbackUrl[0] : callbackUrl;
  return <SignUpForm callbackPath={sanitizeAuthCallbackPath(value)} />;
}

export default function SignUpPage({ searchParams }: PageProps<"/sign-up">) {
  return (
    <>
      <Suspense
        fallback={
          <Spinner
            className="size-6 text-muted-foreground"
            aria-label="Loading"
          />
        }
      >
        <SignUpResolver searchParams={searchParams} />
      </Suspense>
      <p className="max-w-xs text-center text-11 text-muted-foreground">
        By continuing, you agree to {site.name}&apos;s terms of service and
        privacy policy.
      </p>
    </>
  );
}
