import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

// One row inside a settings danger/lifecycle card: consequence copy owns the
// reading width, the action stays visually subordinate at the row end. This
// is a composition boundary, not a deletion-specific primitive, because the
// same scan pattern applies to archive, leave, transfer, and delete controls.
export function SettingsActionRow({
  title,
  description,
  detail,
  destructive = false,
  children,
}: {
  title: string;
  description: string;
  detail?: ReactNode;
  destructive?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between",
        destructive && "border-destructive/30",
      )}
    >
      <div className="min-w-0">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
        {detail ? (
          <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
        ) : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
