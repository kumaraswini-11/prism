"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { organization } from "@/lib/auth-client";

export function AcceptInvitationCard({
  invitationId,
}: {
  invitationId: string;
}) {
  const router = useRouter();
  const [state, setState] = useState<
    | { status: "idle" }
    | { status: "accepting" }
    | { status: "error"; message: string }
  >({ status: "idle" });

  async function accept() {
    setState({ status: "accepting" });
    const { error } = await organization.acceptInvitation({ invitationId });
    if (error) {
      // The plugin enforces email-match, expiry, and revocation — its error
      // is the honest state, surfaced exactly as reported.
      setState({
        status: "error",
        message: error.message ?? "This invitation could not be accepted.",
      });
      return;
    }
    router.push("/");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle render={<h1>Workspace invitation</h1>} className="text-xl" />
        <CardDescription>
          Accept to join the workspace with your signed-in account.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {state.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">
            {state.message}
          </p>
        ) : null}
      </CardContent>
      <CardFooter className="flex-col gap-2">
        {state.status === "error" ? (
          <Button
            render={<Link href="/" />}
            nativeButton={false}
            variant="outline"
            className="w-full"
          >
            Go to your workspaces
          </Button>
        ) : (
          <Button
            type="button"
            className="w-full"
            disabled={state.status === "accepting"}
            onClick={accept}
          >
            {state.status === "accepting" ? "Accepting…" : "Accept invitation"}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
