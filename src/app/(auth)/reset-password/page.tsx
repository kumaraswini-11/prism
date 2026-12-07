import type { Metadata } from "next";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { ResetPasswordForm } from "@/features/auth/components/reset-password-form";

export const metadata: Metadata = {
  title: "Reset password",
  description: "Choose a new Prism account password.",
};

// searchParams is a request-time API under cacheComponents — resolving it
// inside a Suspense boundary lets the shell prerender statically while the
// token-dependent form streams in per request.
async function ResetPasswordResolver({
  searchParams,
}: {
  searchParams: PageProps<"/reset-password">["searchParams"];
}) {
  const { token } = await searchParams;
  const value = Array.isArray(token) ? token[0] : token;
  return <ResetPasswordForm token={value} />;
}

export default function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  return (
    <Suspense
      fallback={
        <Spinner
          className="size-6 text-muted-foreground"
          aria-label="Loading"
        />
      }
    >
      <ResetPasswordResolver searchParams={searchParams} />
    </Suspense>
  );
}
