import type { Route } from "next";
import { redirect } from "next/navigation";

// A team's root is its issue list — the redirect exists so deeper team
// surfaces can land later without breaking links.
export default async function TeamPage({
  params,
}: {
  params: Promise<{ workspaceSlug: string; teamKey: string }>;
}) {
  const { workspaceSlug, teamKey } = await params;
  redirect(`/${workspaceSlug}/teams/${teamKey}/issues` as Route);
}
