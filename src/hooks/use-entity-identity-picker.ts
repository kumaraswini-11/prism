"use client";

import type {
  FieldValues,
  Path,
  PathValue,
  UseFormReturn,
} from "react-hook-form";

import {
  defaultEntityIdentity,
  type EntityColorName,
  type EntityIconName,
} from "@/lib/entity-icon";

// Shared identity-picker draft state for entity creation/editing dialogs.
// Previews the deterministic name-derived suggestion until the user picks
// explicitly, then freezes both halves together so one never drifts.
export function useEntityIdentityPicker<
  T extends FieldValues & {
    name: string;
    icon?: EntityIconName | null;
    color?: EntityColorName | null;
  },
>(form: UseFormReturn<T>) {
  const watchedName = form.watch("name" as Path<T>) as string;
  const pickedIcon = form.watch("icon" as Path<T>) as
    | EntityIconName
    | null
    | undefined;
  const pickedColor = form.watch("color" as Path<T>) as
    | EntityColorName
    | null
    | undefined;

  const identity =
    pickedIcon && pickedColor
      ? { icon: pickedIcon, color: pickedColor }
      : defaultEntityIdentity(watchedName ?? "");

  function onIdentityChange(next: {
    icon: EntityIconName;
    color: EntityColorName;
  }) {
    form.setValue("icon" as Path<T>, next.icon as PathValue<T, Path<T>>, {
      shouldDirty: true,
    });
    form.setValue("color" as Path<T>, next.color as PathValue<T, Path<T>>, {
      shouldDirty: true,
    });
  }

  return { watchedName, identity, onIdentityChange };
}
