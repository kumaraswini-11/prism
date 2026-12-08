import { Button, Section, Text } from "react-email";

import { EmailLayout } from "./components/email-layout";

export function InvitationEmail({
  url,
  workspaceName,
  inviterName,
}: {
  url: string;
  workspaceName: string;
  inviterName: string;
}) {
  return (
    <EmailLayout
      preview={`${inviterName} invited you to ${workspaceName} on Prism`}
    >
      <Section>
        <Text
          style={{
            color: "#18181b",
            fontSize: 20,
            fontWeight: 600,
            margin: "0 0 8px",
          }}
        >
          You&apos;re invited to {workspaceName}
        </Text>
        <Text
          style={{
            color: "#71717a",
            fontSize: 14,
            lineHeight: "22px",
            margin: "0 0 24px",
          }}
        >
          {inviterName} invited you to join the {workspaceName} workspace on
          Prism. This invitation expires in 48 hours.
        </Text>
        <Button
          href={url}
          style={{
            backgroundColor: "#2563eb",
            borderRadius: 8,
            color: "#ffffff",
            display: "inline-block",
            fontSize: 14,
            fontWeight: 600,
            padding: "12px 24px",
            textDecoration: "none",
          }}
        >
          Accept invitation
        </Button>
        <Text
          style={{
            color: "#a1a1aa",
            fontSize: 12,
            lineHeight: "18px",
            margin: "24px 0 0",
          }}
        >
          If you weren&apos;t expecting this invitation, you can ignore this
          email.
        </Text>
      </Section>
    </EmailLayout>
  );
}
