import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { SignOutButton } from "@/features/auth/components/sign-out-button";
import { auth } from "@/lib/auth";

// Session-dependent content streams in at request time inside the Suspense
// boundary — the canonical cacheComponents pattern: the shell prerenders
// statically, the boundary waits for the incoming request.
async function SignedInHome() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/sign-in");
  }

  return (
    <div className="flex flex-col items-center gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="text-xl font-semibold">
          Signed in as {session.user.name}
        </h1>
        <p className="text-sm text-muted-foreground">
          {session.user.email} — the workspace interior arrives in the next
          milestone.
        </p>
      </div>
      <SignOutButton />
    </div>
  );
}

// Interim signed-in state: the real workspace interior is a later milestone.
// This exists so the auth flow is testable end-to-end — sign-in needs an
// honest destination, and a redirect loop back to sign-in is not one.
export default function RootPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center px-4">
      <Suspense
        fallback={
          <Spinner
            className="size-6 text-muted-foreground"
            aria-label="Loading"
          />
        }
      >
        <SignedInHome />
      </Suspense>
    </main>
  );
}
