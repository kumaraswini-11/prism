/**
 * Central product identity — the single source of truth for name, copy,
 * and SEO constants. Import from here; never hardcode product strings
 * in metadata, pages, emails, or UI copy.
 */
export const site = {
  name: "Prism",
  tagline: "The execution workspace for teams that ship.",
  description:
    "Plan cycles, track project health, and move issues through a fast, keyboard-first workflow — free of legacy tracker clutter.",
  keywords: [
    "issue tracker",
    "project management",
    "cycle planning",
    "execution workspace",
  ],
} as const;
