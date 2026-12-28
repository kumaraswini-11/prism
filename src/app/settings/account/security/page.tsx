import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { getAccountAuthMethods, getAccountSessions } from "@/data/account";
import { requireSession } from "@/data/auth";
import {
  PasswordChangeDialog,
  SessionControls,
  SessionReauthentication,
} from "@/features/settings/components/account-settings";
import {
  type AccountSearchParams,
  AccountSettingsShell,
  readAccountFrom,
} from "@/features/settings/components/account-settings-shell";
import { AccountSettingsSkeleton } from "@/features/settings/components/account-settings-skeleton";
import { MfaControls } from "@/features/settings/components/mfa-controls";

export const metadata: Metadata = {
  title: "Security",
  description: "Manage sign-in security for your Prism account.",
};

async function SecuritySettings({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  // Enforce session before invoking authenticated Better Auth APIs so
  // signed-out requests redirect cleanly instead of throwing 401.
  const [from, session] = await Promise.all([
    readAccountFrom(searchParams),
    requireSession(),
  ]);
  const [methods, sessionState] = await Promise.all([
    getAccountAuthMethods(),
    getAccountSessions(),
  ]);

  return (
    <AccountSettingsShell
      from={from}
      title="Security"
      description="Protect your account across every Prism workspace."
    >
      <Card>
        <CardHeader>
          <CardTitle render={<h2>Sign-in methods</h2>} />
          <CardDescription>
            Manage how you prove your identity when signing in.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Password</p>
              <p className="text-sm text-muted-foreground">
                {methods.hasCredentialAccount
                  ? "Password sign-in is enabled for this account."
                  : `This account signs in with ${
                      methods.hasGoogleAccount
                        ? "Google"
                        : "its connected provider"
                    }.`}
              </p>
            </div>
            {methods.hasCredentialAccount ? <PasswordChangeDialog /> : null}
          </div>
          <MfaControls
            enabled={Boolean(session.user.twoFactorEnabled)}
            hasCredentialAccount={methods.hasCredentialAccount}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle render={<h2>Sessions</h2>} />
          <CardDescription>
            Devices currently signed in to this account. Signed in as{" "}
            {session.user.email}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {sessionState.status === "ready" ? (
            <SessionControls
              sessions={sessionState.sessions.map((row) => ({
                id: row.id,
                userAgent: row.userAgent,
                ipAddress: row.ipAddress,
                createdAt: row.createdAt,
                isCurrent: row.token === session.session.token,
              }))}
            />
          ) : (
            <SessionReauthentication
              hasCredentialAccount={methods.hasCredentialAccount}
              hasGoogleAccount={methods.hasGoogleAccount}
              hasMfa={Boolean(session.user.twoFactorEnabled)}
            />
          )}
        </CardContent>
      </Card>
    </AccountSettingsShell>
  );
}

export default function AccountSecurityPage({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  return (
    <Suspense fallback={<AccountSettingsSkeleton />}>
      <SecuritySettings searchParams={searchParams} />
    </Suspense>
  );
}
