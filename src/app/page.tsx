import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Spinner } from "@/components/shadcn-ui/spinner";
import { getSession } from "@/data/auth";
import { getWorkspaceDestination } from "@/data/workspace";

// The dispatcher: this page never renders content of its own. Signed-out
// users go to sign-in; signed-in users go to their workspace if one exists
// or to onboarding otherwise. Keeping the decision server-side and in one
// place means every auth flow can simply land on `/` and end up correct.
async function Dispatch() {
  const session = await getSession();
  if (!session) {
    redirect("/sign-in");
  }
  redirect(await getWorkspaceDestination());
  // Unreachable — redirect() throws — but JSX component typing requires a
  // ReactNode return; a function returning only `never` is rejected.
  return null;
}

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
        <Dispatch />
      </Suspense>
    </main>
  );
}
