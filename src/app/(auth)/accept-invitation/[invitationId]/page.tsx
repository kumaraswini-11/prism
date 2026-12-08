import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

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
    redirect("/sign-in");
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
      <Suspense fallback={null}>
        <Gate params={params} />
      </Suspense>
    </main>
  );
}
