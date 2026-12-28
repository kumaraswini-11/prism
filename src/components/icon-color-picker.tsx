"use client";

import { type KeyboardEvent, useRef, useState } from "react";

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

const ICON_COLUMNS = 7;

function humanizeToken(token: string): string {
  const spaced = token.replaceAll("-", " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function handleListboxKeyDown<T extends string>(
  event: KeyboardEvent<HTMLButtonElement>,
  items: readonly T[],
  index: number,
  columns: number,
  buttonRefs: React.MutableRefObject<(HTMLButtonElement | null)[]>,
  onSelect: (value: T) => void,
) {
  let nextIndex = index;
  switch (event.key) {
    case "ArrowRight":
      nextIndex = (index + 1) % items.length;
      break;
    case "ArrowLeft":
      nextIndex = (index - 1 + items.length) % items.length;
      break;
    case "ArrowDown":
      nextIndex = Math.min(index + columns, items.length - 1);
      break;
    case "ArrowUp":
      nextIndex = Math.max(index - columns, 0);
      break;
    case "Home":
      nextIndex = 0;
      break;
    case "End":
      nextIndex = items.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  const nextItem = items[nextIndex];
  if (nextItem !== undefined) {
    onSelect(nextItem);
    buttonRefs.current[nextIndex]?.focus();
  }
}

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
  const iconRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const colorRefs = useRef<(HTMLButtonElement | null)[]>([]);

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
          {ENTITY_ICON_NAMES.map((iconName, index) => {
            const Glyph = ENTITY_ICONS[iconName];
            const selected = iconName === icon;
            const label = humanizeToken(iconName);
            return (
              <button
                key={iconName}
                ref={(node) => {
                  iconRefs.current[index] = node;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                aria-label={label}
                title={label}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange({ icon: iconName, color })}
                onKeyDown={(event) =>
                  handleListboxKeyDown(
                    event,
                    ENTITY_ICON_NAMES,
                    index,
                    ICON_COLUMNS,
                    iconRefs,
                    (nextIcon) => onChange({ icon: nextIcon, color }),
                  )
                }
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
          {ENTITY_COLOR_NAMES.map((colorName, index) => {
            const selected = colorName === color;
            const label = humanizeToken(colorName);
            return (
              <button
                key={colorName}
                ref={(node) => {
                  colorRefs.current[index] = node;
                }}
                type="button"
                role="option"
                aria-selected={selected}
                aria-label={label}
                title={label}
                tabIndex={selected ? 0 : -1}
                onClick={() => onChange({ icon, color: colorName })}
                onKeyDown={(event) =>
                  handleListboxKeyDown(
                    event,
                    ENTITY_COLOR_NAMES,
                    index,
                    ENTITY_COLOR_NAMES.length,
                    colorRefs,
                    (nextColor) => onChange({ icon, color: nextColor }),
                  )
                }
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
