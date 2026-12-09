"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// The chord keymap — keyboard access that is real, not decorative. `g`
// arms a navigation chord for a short window and the second key completes
// it; lone keys act directly. Two guards make this honest: nothing fires
// while the user is typing anywhere (inputs, textareas, contenteditable,
// or any modifier-chorded keypress), and every chord listed here must
// actually work — the spec's no-dead-UI gate applies to the keyboard too.
//
// `c` reaches the new-issue dialog through a DOM event rather than a
// import — the dialog is a separate island with its own state, and loose
// coupling is the honest price of not restructuring the layout around
// one keystroke.
const CHORD_WINDOW_MS = 800;

export const NEW_ISSUE_EVENT = "prism:new-issue";

export function WorkspaceKeymap({ workspaceSlug }: { workspaceSlug: string }) {
  const router = useRouter();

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
        const destinations: Record<string, string> = {
          h: `/${workspaceSlug}`,
          m: `/${workspaceSlug}/my-work`,
          p: `/${workspaceSlug}/projects`,
        };
        const href = destinations[key];
        if (href) {
          event.preventDefault();
          router.push(href as import("next").Route);
        }
        return;
      }
      if (key === "c") {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent(NEW_ISSUE_EVENT));
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [router, workspaceSlug]);

  return null;
}
