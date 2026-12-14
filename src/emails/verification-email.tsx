import { Button, Section, Text } from "react-email";

import { EmailLayout, emailColors } from "./components/email-layout";

export function VerificationEmail({ url }: { url: string }) {
  return (
    <EmailLayout preview="Verify your email address to finish setting up Prism">
      <Section>
        <Text
          style={{
            color: emailColors.text,
            fontSize: 20,
            fontWeight: 600,
            margin: "0 0 8px",
          }}
        >
          Verify your email
        </Text>
        <Text
          style={{
            color: emailColors.muted,
            fontSize: 14,
            lineHeight: "22px",
            margin: "0 0 24px",
          }}
        >
          Confirm this address to secure your workspace and enable account
          recovery.
        </Text>
        <Button
          href={url}
          style={{
            backgroundColor: emailColors.primary,
            borderRadius: 8,
            color: "#ffffff",
            display: "inline-block",
            fontSize: 14,
            fontWeight: 600,
            padding: "12px 24px",
            textDecoration: "none",
          }}
        >
          Verify email
        </Button>
        <Text
          style={{
            color: emailColors.muted,
            fontSize: 12,
            lineHeight: "18px",
            margin: "24px 0 0",
            wordBreak: "break-all",
          }}
        >
          Or paste this link into your browser: {url}
        </Text>
      </Section>
    </EmailLayout>
  );
}

export default VerificationEmail;
