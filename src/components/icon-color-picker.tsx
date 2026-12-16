"use client";

import { useState } from "react";

import { EntityIcon } from "@/components/entity-icon";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn-ui/popover";
import {
  ENTITY_COLOR_NAMES,
  ENTITY_COLORS,
  ENTITY_ICON_NAMES,
  ENTITY_ICONS,
  type EntityColorName,
  type EntityIconName,
} from "@/lib/entity-icon";
import { cn } from "@/lib/utils";

// Controlled picker for the entity-icon vocabulary: the trigger is the live
// preview tile itself — what you see is exactly what the entity will wear.
// Icon and color pick independently so one choice never clobbers the other.
export function IconColorPicker({
  icon,
  color,
  name,
  onChange,
  disabled,
}: {
  icon: EntityIconName;
  color: EntityColorName;
  /** Drives the fallback letter inside the preview tile */
  name: string;
  onChange: (next: { icon: EntityIconName; color: EntityColorName }) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label="Choose icon and color"
        disabled={disabled}
        className="rounded-md transition-shadow outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <EntityIcon
          icon={icon}
          color={color}
          name={name}
          className="size-8 cursor-pointer rounded-md transition-transform hover:scale-105"
        />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 p-3">
        <div
          className="grid grid-cols-7 gap-0.5"
          role="listbox"
          aria-label="Icon"
        >
          {ENTITY_ICON_NAMES.map((iconName) => {
            const Glyph = ENTITY_ICONS[iconName];
            const selected = iconName === icon;
            return (
              <button
                key={iconName}
                type="button"
                role="option"
                aria-selected={selected}
                aria-label={iconName}
                title={iconName}
                onClick={() => onChange({ icon: iconName, color })}
                className={cn(
                  "flex size-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground",
                  selected && "bg-accent text-foreground ring-1 ring-ring",
                )}
              >
                <Glyph className="size-4" />
              </button>
            );
          })}
        </div>
        <div
          className="mt-3 flex flex-wrap gap-1.5 border-t pt-3"
          role="listbox"
          aria-label="Color"
        >
          {ENTITY_COLOR_NAMES.map((colorName) => {
            const selected = colorName === color;
            return (
              <button
                key={colorName}
                type="button"
                role="option"
                aria-selected={selected}
                aria-label={colorName}
                title={colorName}
                onClick={() => onChange({ icon, color: colorName })}
                className={cn(
                  "size-6 rounded-full transition-transform hover:scale-110",
                  selected &&
                    "ring-2 ring-ring ring-offset-2 ring-offset-background",
                )}
                style={{ backgroundColor: ENTITY_COLORS[colorName] }}
              />
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
