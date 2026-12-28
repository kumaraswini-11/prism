// Static routes win over [workspaceSlug] in the Next.js router, so a
// workspace claiming one of these slugs would shadow or break real routes.
// Extend this list whenever a root-level static route is added.
export const RESERVED_SLUGS = [
  "api",
  "sign-in",
  "sign-up",
  "forgot-password",
  "reset-password",
  "accept-invitation",
  "onboarding",
  "home",
  "inbox",
  "my-work",
  "search",
  "settings",
  "two-factor",
  "new",
] as const;
