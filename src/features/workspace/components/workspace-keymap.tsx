"use client";

import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect } from "react";

import { SHORTCUTS } from "@/features/workspace/shortcuts";

// The chord keymap — keyboard access that is real, not decorative. `g`
// arms a navigation chord for a short window and the second key completes
// it; lone keys act directly. Two guards make this honest: nothing fires
// while the user is typing anywhere (inputs, textareas, contenteditable,
// or any modifier-chorded keypress — except shift, which `?` requires),
// and every chord must actually work — the no-dead-UI gate applies to
// the keyboard too.
//
// Bindings derive from the shared registry in `../shortcuts` — the same
// list the shortcuts sheet documents — so the keys that work and the
// keys that are advertised can never drift apart.
//
// Action keys reach their dialogs through DOM events rather than imports
// — the dialogs are separate islands with their own state, and loose
// coupling is the honest price of not restructuring the layout around
// one keystroke.
const CHORD_WINDOW_MS = 800;

export function WorkspaceKeymap({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    let armedAt = 0;

    function isTyping(target: EventTarget | null): boolean {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      return Boolean(
        target.closest(
          'input, textarea, select, [contenteditable="true"], [role="textbox"]',
        ),
      );
    }

    function onKeyDown(event: KeyboardEvent) {
      // ⇧⌘L / Ctrl+Shift+L — the theme chord Linear and Notion converge on,
      // handled before the modifier bail precisely because the bail exists
      // for other owners' chords. It flips the RESOLVED theme to an explicit
      // opposite — pressing it means "not what I'm looking at", including
      // when the current look comes from the system. No typing guard: the
      // chord inputs no text anywhere, so nothing typed is ever stolen.
      if (
        (event.ctrlKey || event.metaKey) &&
        event.shiftKey &&
        !event.altKey &&
        event.key.toLowerCase() === "l"
      ) {
        event.preventDefault();
        setTheme(resolvedTheme === "dark" ? "light" : "dark");
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) {
        return;
      }
      if (isTyping(event.target)) {
        return;
      }
      const key = event.key.toLowerCase();
      const now = Date.now();

      if (key === "g") {
        armedAt = now;
        return;
      }
      const armed = now - armedAt < CHORD_WINDOW_MS;
      armedAt = 0;

      if (armed) {
        const destination = SHORTCUTS.find(
          (s) => s.suffix !== undefined && s.keys.split(" ")[1] === key,
        );
        if (destination?.suffix !== undefined) {
          event.preventDefault();
          router.push(
            `/${workspaceSlug}${destination.suffix}` as import("next").Route,
          );
        }
        return;
      }
      const action = SHORTCUTS.find(
        (s) => s.event !== undefined && s.keys === key,
      );
      if (action?.event !== undefined) {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent(action.event));
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [router, workspaceSlug, resolvedTheme, setTheme]);

  return null;
}
