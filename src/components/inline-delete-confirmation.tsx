"use client";

import { Button } from "@/components/shadcn-ui/button";

// Low-friction destructive confirmation for row-level, reversible-by-recreate
// objects. Higher-blast-radius operations use dialogs or typed confirmation;
// those product differences are intentional, but the two-step inline pattern
// itself is shared.
export function InlineDeleteConfirmation({
  confirming,
  onConfirmingChange,
  onConfirm,
  isPending,
  label = "Delete",
  confirmLabel = "Confirm delete",
  size = "sm",
}: {
  confirming: boolean;
  onConfirmingChange: (confirming: boolean) => void;
  onConfirm: () => void;
  isPending: boolean;
  label?: string;
  confirmLabel?: string;
  size?: "xs" | "sm";
}) {
  if (!confirming) {
    return (
      <Button
        type="button"
        variant="ghost"
        size={size}
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        disabled={isPending}
        onClick={() => onConfirmingChange(true)}
      >
        {label}
      </Button>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="destructive"
        size={size}
        disabled={isPending}
        onClick={onConfirm}
      >
        {confirmLabel}
      </Button>
      <Button
        type="button"
        variant="ghost"
        size={size}
        disabled={isPending}
        onClick={() => onConfirmingChange(false)}
      >
        Cancel
      </Button>
    </>
  );
}
