"use client";

import { Button } from "@/components/shadcn-ui/button";
import { Separator } from "@/components/shadcn-ui/separator";
import { readAuthCallbackPath } from "@/lib/auth-callback";
import { authClient } from "@/lib/auth-client";

// GitHub was removed per the honest-UI rule — only providers with real
// backing configuration get a button. Google is wired through Better Auth.
export function OAuthButtons() {
  function signInWithGoogle() {
    void authClient.signIn.social({
      provider: "google",
      callbackURL: `${window.location.origin}${readAuthCallbackPath()}`,
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={signInWithGoogle}
      >
        Continue with Google
      </Button>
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
