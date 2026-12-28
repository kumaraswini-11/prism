"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import type { ActionFailure } from "@/lib/action-helpers";

type MutationOutcome =
  | { ok: true }
  | { ok?: unknown }
  | ActionFailure
  | { error?: string }
  | undefined;

// Shared lifecycle for non-form Server Action mutations: clears any previous
// error before retrying, executes inside a React transition, surfaces the
// honest error message on failure, and optionally refreshes the server route.
export function useActionMutation(options?: {
  refreshOnSuccess?: boolean;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function run(action: () => Promise<MutationOutcome>, onSuccess?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (
        result &&
        (("ok" in result && result.ok === false) ||
          ("error" in result &&
            typeof result.error === "string" &&
            result.error))
      ) {
        setError(
          "error" in result && typeof result.error === "string"
            ? result.error
            : "Something went wrong. Please try again.",
        );
        return;
      }
      if (options?.refreshOnSuccess !== false) {
        router.refresh();
      }
      options?.onSuccess?.();
      onSuccess?.();
    });
  }

  return { error, isPending, run, clearError: () => setError(null) };
}
