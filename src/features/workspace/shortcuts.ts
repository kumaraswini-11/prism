// The single source of truth for every keyboard shortcut in the workspace.
// Two consumers read this same list: the keymap listener (which enacts it)
// and the shortcuts sheet (which documents it). If they read from separate
// places, the documentation drifts silently and becomes dead UI in print
// form — the exact dishonesty the no-dead-UI gate exists to catch. Adding
// a shortcut means one line here, and behavior plus docs move together.
//
// Shape encodes behavior honestly: entries with `suffix` are navigation
// chords (g then key), entries with `event` are lone-key actions dispatched
// as DOM events to whichever island owns the dialog. The palette's own
// chord (cmd/ctrl-K) is neither — the palette listens for it internally,
// so the entry carries neither field and exists for documentation only.

export const NEW_ISSUE_EVENT = "prism:new-issue";
export const SHORTCUTS_EVENT = "prism:shortcuts";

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
    keys: "?",
    description: "Keyboard shortcuts",
    group: "Actions",
    event: SHORTCUTS_EVENT,
  },
];
