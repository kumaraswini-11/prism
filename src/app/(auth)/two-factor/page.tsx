import type { Metadata } from "next";

import { TwoFactorForm } from "@/features/auth/components/two-factor-form";

export const metadata: Metadata = {
  title: "Two-factor authentication",
  description: "Verify your second authentication factor.",
};

export default function TwoFactorPage() {
  return <TwoFactorForm />;
}
