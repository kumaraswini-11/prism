import { createElement, type ReactElement } from "react";
import { Resend } from "resend";

import { InvitationEmail } from "@/emails/invitation-email";
import { ResetPasswordEmail } from "@/emails/reset-password-email";
import { VerificationEmail } from "@/emails/verification-email";
import { env } from "@/env";

// Lazily constructed so the absence of a key never crashes construction —
// development without a Resend key renders emails to the console instead
// of failing, which is honest: nothing pretends to have been sent.
const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

// Redact recipient PII before emitting log lines.
function redactEmail(address: string): string {
  const at = address.indexOf("@");
  if (at === -1) return "[redacted]";
  return `***@${address.slice(at + 1)}`;
}

export async function sendEmail({
  to,
  subject,
  react,
}: {
  to: string;
  subject: string;
  react: ReactElement;
}) {
  if (!resend) {
    // Only pull in react-email's HTML renderer during local development so
    // Turbopack never traces prettier/dev tooling into production bundles.
    if (env.NODE_ENV === "development") {
      const { render } = await import("react-email");
      const html = await render(react);
      console.info(
        `[email] RESEND_API_KEY not set — rendered instead of sending.\n` +
          `  to: ${redactEmail(to)}\n  subject: ${subject}\n  html length: ${html.length}`,
      );
      return;
    }
    console.warn(
      `[email] RESEND_API_KEY not set — skipped "${subject}" to ${redactEmail(to)}.`,
    );
    return;
  }
  // The Resend SDK reports API failures in its return value — it does not
  // throw. A rejected send (unverified domain, recipient outside the testing
  // domain's allowlist, bad key) must be visible server-side; sending stays
  // fire-and-forget because the triggering record (invitation, reset token)
  // is valid regardless of delivery.
  const { error } = await resend.emails.send(
    {
      from: env.EMAIL_FROM,
      to,
      subject,
      react,
    },
    { idempotencyKey: crypto.randomUUID() },
  );
  if (error) {
    console.error(
      `[email] Resend rejected "${subject}" to ${redactEmail(to)}: ${error.name} — ${error.message}`,
    );
  }
}

export function sendVerificationEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}) {
  return sendEmail({
    to,
    subject: "Verify your email — Prism",
    react: createElement(VerificationEmail, { url }),
  });
}

export function sendPasswordResetEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}) {
  return sendEmail({
    to,
    subject: "Reset your password — Prism",
    react: createElement(ResetPasswordEmail, { url }),
  });
}

export function sendOrganizationInvitationEmail({
  to,
  url,
  workspaceName,
  inviterName,
}: {
  to: string;
  url: string;
  workspaceName: string;
  inviterName: string;
}) {
  return sendEmail({
    to,
    subject: `${inviterName} invited you to ${workspaceName} — Prism`,
    react: createElement(InvitationEmail, { url, workspaceName, inviterName }),
  });
}
