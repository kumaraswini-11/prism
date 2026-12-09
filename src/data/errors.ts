import "server-only";

// Action-layer error types, deliberately free of next/* imports so domain
// DAL modules can throw them without dragging the request-context layer
// (headers, navigation) into every consumer.

// Thrown when a member tries to act beyond their role. Distinct type so
// actions can map it to an honest error result — a thrown generic Error
// inside a server action surfaces to the client as an opaque digest, which
// is the opposite of honest UI.
export class PermissionDeniedError extends Error {
  constructor(message = "You don't have permission to do this.") {
    super(message);
    this.name = "PermissionDeniedError";
  }
}

// Input violations that correct UI can't produce but stale or crafted
// requests can — an assignee who left the workspace, a label from another
// team. Mapped to honest action errors alongside PermissionDeniedError.
export class DomainValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DomainValidationError";
  }
}
