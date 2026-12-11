import type { Metadata } from "next";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { redirectIfAuthenticated } from "@/data/auth";
import { TwoFactorForm } from "@/features/auth/components/two-factor-form";

export const metadata: Metadata = {
  title: "Two-factor authentication",
  description: "Verify your second authentication factor.",
};

// A challenge session is intentionally not a signed-in session, so the only
// safe gate here is the inverse one: fully authenticated users leave, while
// pre-session challenge users can complete verification.
async function TwoFactorResolver() {
  await redirectIfAuthenticated();
  return <TwoFactorForm />;
}

export default function TwoFactorPage() {
  return (
    <Suspense
      fallback={
        <Spinner
          className="size-6 text-muted-foreground"
          aria-label="Loading"
        />
      }
    >
      <TwoFactorResolver />
    </Suspense>
  );
}
