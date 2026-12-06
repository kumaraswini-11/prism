/**
 * Central product identity — the single source of truth for name, copy,
 * and SEO constants. Import from here; never hardcode product strings
 * in metadata, pages, emails, or UI copy.
 */
export const site = {
  name: "Prism",
  tagline: "Turn unstructured ideas into shipping software.",
  description:
    "Turn unstructured ideas into shipping software — an AI-native issue tracker and sprint workspace.",
  keywords: [
    "issue tracker",
    "project management",
    "sprint planning",
    "AI project management",
  ],
} as const;
