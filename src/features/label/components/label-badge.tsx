import { Badge } from "@/components/shadcn-ui/badge";
import { cn } from "@/lib/utils";

// A label chip: the color dot is the identity, the name is the text.
// Composes the Badge primitive (outline variant — quiet by design, dense
// rows already carry a lot per pixel) rather than hand-rolling chip styles.
export function LabelBadge({
  name,
  color,
  className,
}: {
  name: string;
  color: string;
  className?: string;
}) {
  return (
    <Badge variant="outline" className={cn("gap-1.5 font-normal", className)}>
      <span
        aria-hidden
        className="size-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      {name}
    </Badge>
  );
}
