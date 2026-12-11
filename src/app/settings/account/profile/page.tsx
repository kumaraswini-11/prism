import type { Metadata } from "next";
import { Suspense } from "react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { requireSession } from "@/data/auth";
import {
  AppearanceControl,
  ProfileForm,
} from "@/features/settings/components/account-settings";
import {
  type AccountSearchParams,
  AccountSettingsShell,
  readAccountFrom,
} from "@/features/settings/components/account-settings-shell";
import { AccountSettingsSkeleton } from "@/features/settings/components/account-settings-skeleton";

export const metadata: Metadata = {
  title: "Profile",
  description: "Manage your Prism profile identity.",
};

async function ProfileSettings({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  const [from, session] = await Promise.all([
    readAccountFrom(searchParams),
    requireSession(),
  ]);

  return (
    <AccountSettingsShell
      from={from}
      title="Profile"
      description="How you appear across every Prism workspace."
    >
      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            Identity
          </CardTitle>
          <CardDescription>
            Your email is {session.user.email}. It identifies this account
            across every workspace.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm
            defaultValues={{ name: session.user.name }}
            image={session.user.image}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle role="heading" aria-level={2}>
            Appearance
          </CardTitle>
          <CardDescription>
            Choose how Prism looks in this browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AppearanceControl />
        </CardContent>
      </Card>
    </AccountSettingsShell>
  );
}

export default function AccountProfilePage({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  return (
    <Suspense fallback={<AccountSettingsSkeleton />}>
      <ProfileSettings searchParams={searchParams} />
    </Suspense>
  );
}
