import { type ReactNode, Suspense } from "react";

import { requireSession } from "@/data/auth";

async function SessionGate({ children }: { children: ReactNode }) {
  await requireSession();
  return children;
}

// Account settings are intentionally outside the workspace shell: identity,
// security, and personal preferences are global across workspaces.
export default function AccountSettingsLayout({
  children,
}: LayoutProps<"/settings">) {
  return (
    <div className="flex flex-1 flex-col">
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
        <Suspense fallback={null}>
          <SessionGate>{children}</SessionGate>
        </Suspense>
      </main>
    </div>
  );
}
