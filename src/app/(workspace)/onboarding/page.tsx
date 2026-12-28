import type { Metadata } from "next";

import { CreateWorkspaceForm } from "@/features/workspace/components/create-workspace-form";

export const metadata: Metadata = {
  title: "Create your workspace",
};

export default function OnboardingPage() {
  return (
    <main className="flex min-h-svh items-center justify-center p-6">
      <CreateWorkspaceForm />
    </main>
  );
}
