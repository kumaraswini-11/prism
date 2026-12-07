import type { ReactNode } from "react";
import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from "react-email";

// Shared shell for every transactional email — branding, widths, and base
// typography live here exactly once. Email clients require inline styles,
// so the design tokens are materialized as constants rather than CSS vars.
const colors = {
  background: "#f4f4f5",
  card: "#ffffff",
  text: "#18181b",
  muted: "#71717a",
  border: "#e4e4e7",
  primary: "#2563eb",
} as const;

export function EmailLayout({
  preview,
  children,
}: {
  preview: string;
  children: ReactNode;
}) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          backgroundColor: colors.background,
          margin: 0,
          padding: "32px 16px",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <Container
          style={{
            backgroundColor: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 12,
            margin: "0 auto",
            maxWidth: 480,
            padding: "32px 24px",
          }}
        >
          <Section style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: colors.text,
                fontSize: 18,
                fontWeight: 700,
                margin: 0,
              }}
            >
              ▲ Prism
            </Text>
          </Section>
          {children}
          <Section
            style={{
              borderTop: `1px solid ${colors.border}`,
              marginTop: 32,
              paddingTop: 16,
            }}
          >
            <Text
              style={{
                color: colors.muted,
                fontSize: 12,
                lineHeight: "18px",
                margin: 0,
              }}
            >
              You received this email because of activity on your Prism account.
              If this wasn&apos;t you, you can ignore it.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
