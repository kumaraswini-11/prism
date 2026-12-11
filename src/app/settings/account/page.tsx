import type { Route } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import {
  type AccountSearchParams,
  readAccountFrom,
} from "@/features/settings/components/account-settings-shell";

async function AccountSettingsRedirect({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  const from = await readAccountFrom(searchParams);
  return redirect(
    `/settings/account/profile${from ? `?from=${encodeURIComponent(from)}` : ""}` as Route,
  );
}

export default function AccountSettingsPage({
  searchParams,
}: {
  searchParams: AccountSearchParams;
}) {
  return (
    <Suspense fallback={null}>
      <AccountSettingsRedirect searchParams={searchParams} />
    </Suspense>
  );
}
