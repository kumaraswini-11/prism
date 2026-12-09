import { cn } from "@/lib/utils";

// The workflow state glyph language, modeled on Linear's: the CATEGORY
// decides the shape (dashed ring backlog, ring todo, partial fill in
// progress, filled with check done, crossed canceled), the state's own
// color supplies the hue. Rendered as raw SVG because the partial-fill
// states have no honest icon-font equivalent.
export function StateIcon({
  category,
  color,
  className,
}: {
  category: string;
  color: string;
  className?: string;
}) {
  const size = 14;
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 14 14",
    "aria-hidden": true as const,
    className: cn("shrink-0", className),
  };

  switch (category) {
    case "backlog":
      return (
        <svg {...common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
            strokeDasharray="2.5 2"
          />
        </svg>
      );
    case "triage":
      return (
        <svg {...common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <circle cx="7" cy="7" r="2" fill={color} />
        </svg>
      );
    case "unstarted":
      return (
        <svg {...common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
        </svg>
      );
    case "started":
      return (
        <svg {...common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
          <path
            d="M 7 1.5 A 5.5 5.5 0 0 1 7 12.5 Z"
            fill={color}
            transform="rotate(-45 7 7)"
          />
        </svg>
      );
    case "completed":
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="7" cy="7" r="6" fill={color} />
          <path
            d="M 4.5 7.2 L 6.3 9 L 9.5 5.2"
            fill="none"
            stroke="white"
            strokeWidth="1.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "canceled":
      return (
        <svg {...common} aria-hidden="true">
          <circle cx="7" cy="7" r="6" fill={color} />
          <path
            d="M 5 5 L 9 9 M 9 5 L 5 9"
            stroke="white"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      );
    default:
      return (
        <svg {...common} aria-hidden="true">
          <circle
            cx="7"
            cy="7"
            r="5.5"
            fill="none"
            stroke={color}
            strokeWidth="1.5"
          />
        </svg>
      );
  }
}
