import { type ReactNode, Suspense } from "react";

import { requireSession } from "@/data/auth";

// The authenticated interior. cacheComponents forbids a top-level session
// await in the layout — it would hold the whole segment hostage to the
// request read — so the gate sits inside a Suspense boundary and streams in,
// per the official authentication-with-cache-components guidance. This is a
// UX gate only: data access independently re-verifies wherever it happens,
// because layout protection alone is not security.
async function SessionGate({ children }: { children: ReactNode }) {
  await requireSession();
  return children;
}

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <SessionGate>{children}</SessionGate>
    </Suspense>
  );
}
