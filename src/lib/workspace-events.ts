// Cross-feature DOM event names for global workspace overlays/actions.
// Lives in lib/ so features (e.g., issue board/dialog) can dispatch or listen
// without importing from the workspace feature module.
export const NEW_ISSUE_EVENT = "prism:new-issue";
export const SHORTCUTS_EVENT = "prism:shortcuts";
