import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { Skeleton } from "@/components/shadcn-ui/skeleton";
import { getSession } from "@/data/auth";
import { AcceptInvitationCard } from "@/features/workspace/components/accept-invitation-card";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Accept invitation — ${site.name}`,
};

// cacheComponents: params is request-time data on dynamic routes, so it is
// awaited inside the Suspense boundary together with the session read —
// never in the prerendered shell. Branch 2 of the acceptance flow: the
// plugin enforces email-match on acceptance, so a session must exist first.
async function Gate({ params }: { params: Promise<{ invitationId: string }> }) {
  const { invitationId } = await params;
  const session = await getSession();
  if (!session) {
    const callbackUrl = `/accept-invitation/${encodeURIComponent(invitationId)}`;
    redirect(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }
  return <AcceptInvitationCard invitationId={invitationId} />;
}

export default function AcceptInvitationPage({
  params,
}: {
  params: Promise<{ invitationId: string }>;
}) {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <Suspense
        fallback={
          // Card-shaped so the layout does not jump when the real card
          // streams in.
          <Skeleton className="h-64 w-full max-w-md rounded-xl" aria-hidden />
        }
      >
        <Gate params={params} />
      </Suspense>
    </main>
  );
}
