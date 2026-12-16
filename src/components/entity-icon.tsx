import {
  ENTITY_COLORS,
  ENTITY_ICONS,
  isEntityColor,
  isEntityIcon,
} from "@/lib/entity-icon";
import { cn } from "@/lib/utils";

// The single visual-identity tile for teams and projects: a curated glyph in
// the entity color on a tinted rounded square. Rendered wherever an entity's
// identity appears — sidebar, project rows, headers, picker previews — so the
// visual language can never drift between surfaces. Falls back to the first
// letter when no icon is chosen (pre-feature rows, or an identity the user
// never customized); an unknown stored name degrades to the same fallback
// instead of breaking the surface.
export function EntityIcon({
  icon,
  color,
  name,
  className,
}: {
  /** Stored vocabulary name — anything else (legacy, drift) falls back */
  icon?: string | null;
  color?: string | null;
  /** Drives the letter fallback; also the accessible name when meaningful */
  name: string;
  className?: string;
}) {
  const hex = color && isEntityColor(color) ? ENTITY_COLORS[color] : null;
  const glyph = icon && isEntityIcon(icon) ? ENTITY_ICONS[icon] : null;
  const Glyph = glyph;

  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-5 shrink-0 items-center justify-center rounded",
        !hex && "bg-muted",
        className,
      )}
      style={hex ? { backgroundColor: `${hex}1f`, color: hex } : undefined}
    >
      {Glyph ? (
        // Percentage sizing so the glyph scales with whatever tile size the
        // surface chose — inline style because proportional geometry is data,
        // not a utility class (and arbitrary values are lint-banned here).
        <Glyph style={{ width: "62%", height: "62%" }} strokeWidth={2.25} />
      ) : (
        <span
          className={cn(
            "leading-none font-semibold uppercase",
            !hex && "text-muted-foreground",
          )}
          style={{ fontSize: "0.625rem" }}
        >
          {name.trim().charAt(0) || "?"}
        </span>
      )}
    </span>
  );
}
