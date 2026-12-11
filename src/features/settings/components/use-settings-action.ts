"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type ActionResult = { error?: string } | { ok?: unknown } | undefined;

// Shared lifecycle for non-form settings mutations: clear the previous error,
// run inside a transition, surface the action's honest error, and refresh the
// server surface after success. Callers compose navigation or dialog cleanup
// through callbacks instead of duplicating the transition machinery.
export function useSettingsAction(options?: {
  refreshOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSuccess?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result && "error" in result && result.error) {
        setError(result.error);
        return;
      }
      if (options?.refreshOnSuccess !== false) {
        router.refresh();
      }
      options?.onSuccess?.();
      onSuccess?.();
    });
  }

  return { error, isPending, run };
}
