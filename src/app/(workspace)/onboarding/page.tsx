import type { Metadata } from "next";

import { CreateWorkspaceForm } from "@/features/workspace/components/create-workspace-form";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: `Create your workspace — ${site.name}`,
};

export default function OnboardingPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <CreateWorkspaceForm />
    </main>
  );
}
