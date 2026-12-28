"use client";

import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn-ui/dialog";
import { Kbd } from "@/components/shadcn-ui/kbd";
import { SHORTCUTS } from "@/features/workspace/shortcuts";
import { SHORTCUTS_EVENT } from "@/lib/workspace-events";

// The reference sheet — a lookup overlay, not a destination. It opens over
// whatever the user is doing (`?` from anywhere, or the palette's entry),
// because a cheatsheet you must navigate away to read defeats its purpose.
// Everything it shows comes from the same registry the keymap enacts, so
// what is advertised and what works are the same list by construction.
export function ShortcutsSheet() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    function onOpen() {
      setOpen(true);
    }
    document.addEventListener(SHORTCUTS_EVENT, onOpen);
    return () => document.removeEventListener(SHORTCUTS_EVENT, onOpen);
  }, []);

  const groups = ["Navigation", "Actions"] as const;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Chords are two keys in sequence — press{" "}
            <Kbd className="mx-0.5">g</Kbd>, then the key. Shortcuts never fire
            while typing.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {groups.map((group) => (
            <div key={group}>
              <p className="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {group}
              </p>
              <ul className="divide-y divide-border">
                {SHORTCUTS.filter((s) => s.group === group).map((s) => (
                  <li
                    key={s.keys}
                    className="flex items-center justify-between gap-4 py-2"
                  >
                    <span className="text-sm">{s.description}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {s.keys.split(" ").map((token) => (
                        <Kbd key={token}>{token}</Kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
