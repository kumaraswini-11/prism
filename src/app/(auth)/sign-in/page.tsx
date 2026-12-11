import type { Metadata } from "next";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { redirectIfAuthenticated } from "@/data/auth";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { sanitizeAuthCallbackPath } from "@/lib/auth-callback";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Prism workspace.",
};

// Session and callback resolution are request-time work under cacheComponents,
// so both stay inside the Suspense boundary. A signed-in user never sees a
// credential form; the root dispatcher sends them to the correct workspace.
async function SignInResolver({
  searchParams,
}: {
  searchParams: PageProps<"/sign-in">["searchParams"];
}) {
  await redirectIfAuthenticated();
  const { callbackUrl } = await searchParams;
  const value = Array.isArray(callbackUrl) ? callbackUrl[0] : callbackUrl;
  return <SignInForm callbackPath={sanitizeAuthCallbackPath(value)} />;
}

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <Suspense
      fallback={
        <Spinner
          className="size-6 text-muted-foreground"
          aria-label="Loading"
        />
      }
    >
      <SignInResolver searchParams={searchParams} />
    </Suspense>
  );
}
