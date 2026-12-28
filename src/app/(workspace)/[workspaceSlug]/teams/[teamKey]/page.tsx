import type { Route } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

// A team's root is its issue list — the redirect exists so deeper team
// surfaces can land later without breaking links.
async function TeamRedirect({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug, teamKey } = await params;
  redirect(`/${workspaceSlug}/teams/${teamKey}/issues` as Route);
  return null;
}

export default function TeamPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <TeamRedirect params={params} />
    </Suspense>
  );
}
