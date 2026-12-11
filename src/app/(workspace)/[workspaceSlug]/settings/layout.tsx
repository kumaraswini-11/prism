import { Suspense } from "react";

import { SettingsNav } from "@/features/settings/components/settings-nav";

export default function SettingsLayout({
  children,
  params,
}: LayoutProps<"/[workspaceSlug]/settings">) {
  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 py-2 lg:flex-row lg:gap-10">
      <Suspense fallback={<div className="h-8 w-full lg:h-auto lg:w-48" />}>
        <SettingsNavBoundary params={params} />
      </Suspense>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

async function SettingsNavBoundary({
  params,
}: {
  params: LayoutProps<"/[workspaceSlug]/settings">["params"];
}) {
  const { workspaceSlug } = await params;
  return <SettingsNav workspaceSlug={workspaceSlug} />;
}
