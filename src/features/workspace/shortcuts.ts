// The single source of truth for every keyboard shortcut in the workspace.
// Two consumers read this same list: the keymap listener (which enacts it)
// and the shortcuts sheet (which documents it). If they read from separate
// places, the documentation drifts silently and becomes dead UI in print
// form — the exact dishonesty the no-dead-UI gate exists to catch. Adding
// a shortcut means one line here, and behavior plus docs move together.
//
// Shape encodes behavior honestly: entries with `suffix` are navigation
// chords (g then key), entries with `event` are lone-key actions dispatched
// as DOM events to whichever island owns the dialog. Entries with neither
// are documentation-only for chords owned elsewhere — the palette listens
// for cmd/ctrl-K internally, the sidebar provider for cmd/ctrl-B, and the
// keymap itself intercepts ctrl/cmd-shift-L before its own modifier bail.

import { NEW_ISSUE_EVENT, SHORTCUTS_EVENT } from "@/lib/workspace-events";

export { NEW_ISSUE_EVENT, SHORTCUTS_EVENT };

export type Shortcut = {
  keys: string;
  description: string;
  group: "Navigation" | "Actions";
  suffix?: string;
  event?: string;
};

export const SHORTCUTS: readonly Shortcut[] = [
  {
    keys: "g h",
    description: "Go to Home",
    group: "Navigation",
    suffix: "",
  },
  {
    keys: "g m",
    description: "Go to My Work",
    group: "Navigation",
    suffix: "/my-work",
  },
  {
    keys: "g p",
    description: "Go to Projects",
    group: "Navigation",
    suffix: "/projects",
  },
  {
    keys: "c",
    description: "New issue",
    group: "Actions",
    event: NEW_ISSUE_EVENT,
  },
  {
    keys: "⌘K",
    description: "Command palette (Ctrl+K on Windows/Linux)",
    group: "Actions",
  },
  {
    keys: "⌘J",
    description: "Toggle Prism AI Copilot (Ctrl+J on Windows/Linux)",
    group: "Actions",
  },
  {
    keys: "⌘B",
    description: "Toggle sidebar (Ctrl+B on Windows/Linux)",
    group: "Actions",
  },
  {
    keys: "⇧⌘L",
    description: "Toggle light/dark theme (Ctrl+Shift+L on Windows/Linux)",
    group: "Actions",
  },
  {
    keys: "?",
    description: "Keyboard shortcuts",
    group: "Actions",
    event: SHORTCUTS_EVENT,
  },
];
