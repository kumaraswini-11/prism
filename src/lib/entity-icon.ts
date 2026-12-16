import type { LucideIcon } from "lucide-react";
import {
  Anchor,
  BarChart3,
  Bell,
  BookOpen,
  Boxes,
  Bug,
  Cloud,
  Code,
  Coffee,
  Compass,
  Cpu,
  Database,
  Feather,
  Flag,
  FlaskConical,
  Gauge,
  Gem,
  GitBranch,
  Globe,
  Heart,
  Inbox,
  Key,
  Layers,
  Lightbulb,
  Lock,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  PenTool,
  PieChart,
  Rocket,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Target,
  Telescope,
  Terminal,
  TrendingUp,
  Umbrella,
  Users,
  Video,
  Wrench,
  Zap,
} from "lucide-react";

// One source of truth for team/project visual identity (spec:
// docs/spec/006-entity-identity-and-creation-ux.md). The database stores these NAMES as
// plain text — the vocabulary is the only place names meet components and
// hexes, so a rename or palette adjust lands everywhere at once. Both the
// zod schemas and the picker derive from these tables; nothing re-lists them.

// Curated for software-work semantics at small sizes — every glyph must stay
// legible inside a 16px tile, which is why the set favors bold simple shapes
// over detailed ones.
export const ENTITY_ICONS = {
  zap: Zap,
  bug: Bug,
  rocket: Rocket,
  target: Target,
  palette: Palette,
  shield: Shield,
  smartphone: Smartphone,
  globe: Globe,
  database: Database,
  wrench: Wrench,
  "flask-conical": FlaskConical,
  megaphone: Megaphone,
  heart: Heart,
  star: Star,
  package: Package,
  cloud: Cloud,
  lock: Lock,
  users: Users,
  "book-open": BookOpen,
  lightbulb: Lightbulb,
  layers: Layers,
  cpu: Cpu,
  "git-branch": GitBranch,
  compass: Compass,
  flag: Flag,
  gauge: Gauge,
  inbox: Inbox,
  sparkles: Sparkles,
  boxes: Boxes,
  telescope: Telescope,
  code: Code,
  terminal: Terminal,
  "pie-chart": PieChart,
  "bar-chart": BarChart3,
  "trending-up": TrendingUp,
  "message-square": MessageSquare,
  bell: Bell,
  key: Key,
  "pen-tool": PenTool,
  video: Video,
  anchor: Anchor,
  umbrella: Umbrella,
  coffee: Coffee,
  feather: Feather,
  gem: Gem,
} as const satisfies Record<string, LucideIcon>;

export type EntityIconName = keyof typeof ENTITY_ICONS;
export const ENTITY_ICON_NAMES = Object.keys(ENTITY_ICONS) as EntityIconName[];

// Fixed mid-tone hues — readable as a small glyph on both light and dark
// surfaces, which is why they are hexes rather than theme tokens: entity
// identity is decorative brand color, not semantic UI color, and it must not
// shift meaning between themes. Tailwind-600-scale adjacent values.
export const ENTITY_COLORS = {
  red: "#dc2626",
  orange: "#ea580c",
  amber: "#d97706",
  green: "#16a34a",
  teal: "#0d9488",
  cyan: "#0891b2",
  blue: "#2563eb",
  indigo: "#4f46e5",
  violet: "#7c3aed",
  pink: "#db2777",
  slate: "#64748b",
} as const;

export type EntityColorName = keyof typeof ENTITY_COLORS;
export const ENTITY_COLOR_NAMES = Object.keys(
  ENTITY_COLORS,
) as EntityColorName[];

export function isEntityIcon(value: string): value is EntityIconName {
  return value in ENTITY_ICONS;
}

export function isEntityColor(value: string): value is EntityColorName {
  return value in ENTITY_COLORS;
}

// Deterministic suggestion for creation flows, derived from the typed name:
// the preview tile tracks what the user types, two entities created in a row
// do not look identical, and nothing is random — reopening a dialog on the
// same draft shows the same identity. A manual pick always wins over the
// suggestion; the suggestion never overwrites a choice.
export function defaultEntityIdentity(name: string): {
  icon: EntityIconName;
  color: EntityColorName;
} {
  let hash = 0;
  for (let index = 0; index < name.length; index += 1) {
    hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
  }
  // Modulo keeps the index in range by construction — the `??` fallback only
  // satisfies noUncheckedIndexedAccess, it can never actually engage.
  return {
    icon: ENTITY_ICON_NAMES[hash % ENTITY_ICON_NAMES.length] ?? "zap",
    color: ENTITY_COLOR_NAMES[hash % ENTITY_COLOR_NAMES.length] ?? "blue",
  };
}
