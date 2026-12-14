"use client";

import { useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import { Separator } from "@/components/shadcn-ui/separator";
import { authClient } from "@/lib/auth-client";

// GitHub was removed per the honest-UI rule — only providers with real
// backing configuration get a button. Google is wired through Better Auth.
export function OAuthButtons({ callbackPath }: { callbackPath: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signInWithGoogle() {
    setPending(true);
    setError(null);
    // On success the browser navigates away to the provider — the pending
    // state never needs resetting. On failure it does.
    try {
      const result = await authClient.signIn.social({
        provider: "google",
        callbackURL: `${window.location.origin}${callbackPath}`,
      });
      if (result?.error) {
        setPending(false);
        setError("Google sign-in failed to start. Try again.");
      }
    } catch {
      setPending(false);
      setError("Google sign-in failed to start. Try again.");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={pending}
        onClick={signInWithGoogle}
      >
        {pending ? "Redirecting…" : "Continue with Google"}
      </Button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <div className="my-6 flex items-center gap-3">
        <Separator className="flex-1" />
        <span className="text-11 font-medium tracking-wide text-muted-foreground uppercase">
          Or continue with email
        </span>
        <Separator className="flex-1" />
      </div>
    </>
  );
}
