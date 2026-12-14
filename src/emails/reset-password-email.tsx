import { Button, Section, Text } from "react-email";

import { EmailLayout, emailColors } from "./components/email-layout";

export function ResetPasswordEmail({ url }: { url: string }) {
  return (
    <EmailLayout preview="Reset your Prism password">
      <Section>
        <Text
          style={{
            color: emailColors.text,
            fontSize: 20,
            fontWeight: 600,
            margin: "0 0 8px",
          }}
        >
          Reset your password
        </Text>
        <Text
          style={{
            color: emailColors.muted,
            fontSize: 14,
            lineHeight: "22px",
            margin: "0 0 24px",
          }}
        >
          We received a request to reset the password for your account. This
          link expires in one hour and can only be used once.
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
          Reset password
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

export default ResetPasswordEmail;
