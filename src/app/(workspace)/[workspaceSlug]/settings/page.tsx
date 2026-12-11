import type { Route } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

export default function SettingsPage({
  params,
}: PageProps<"/[workspaceSlug]/settings">) {
  return (
    <Suspense>
      <SettingsRedirect params={params} />
    </Suspense>
  );
}

async function SettingsRedirect({
  params,
}: {
  params: PageProps<"/[workspaceSlug]/settings">["params"];
}) {
  const { workspaceSlug } = await params;
  return redirect(`/${workspaceSlug}/settings/general` as Route);
}
