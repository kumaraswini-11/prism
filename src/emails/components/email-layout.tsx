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

import { site } from "@/lib/site";

// Shared shell for every transactional email — branding, widths, and base
// typography live here exactly once. Email clients require inline styles,
// so the design tokens are materialized as constants rather than CSS vars.
// The product's palette, materialized: warm paper canvas, deep slate ink,
// and the warm salmon brand — the hex equivalents of the globals.css oklch
// tokens, because email clients require inline styles.
export const emailColors = {
  background: "#F8F7F3",
  card: "#ffffff",
  text: "#23262F",
  muted: "#5C6270",
  subtle: "#5C6270",
  border: "#E4E1DA",
  primary: "#C8423A",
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
          backgroundColor: emailColors.background,
          margin: 0,
          padding: "32px 16px",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <Container
          style={{
            backgroundColor: emailColors.card,
            border: `1px solid ${emailColors.border}`,
            borderRadius: 12,
            margin: "0 auto",
            maxWidth: 480,
            padding: "32px 24px",
          }}
        >
          <Section style={{ marginBottom: 24 }}>
            <Text
              style={{
                color: emailColors.text,
                fontSize: 18,
                fontWeight: 700,
                margin: 0,
              }}
            >
              {site.name}
            </Text>
          </Section>
          {children}
          <Section
            style={{
              borderTop: `1px solid ${emailColors.border}`,
              marginTop: 32,
              paddingTop: 16,
            }}
          >
            <Text
              style={{
                color: emailColors.muted,
                fontSize: 12,
                lineHeight: "18px",
                margin: 0,
              }}
            >
              You received this email because of activity on your {site.name}{" "}
              account. If this wasn&apos;t you, you can ignore it.
            </Text>
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
