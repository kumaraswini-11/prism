import { z } from "zod";

// Machine-readable error categories returned by Server Actions and ready to
// map cleanly to HTTP status codes or MCP tool errors.
export type ActionErrorCode =
  | "validation"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "bad_request";

export type ActionFailure = {
  ok: false;
  code: ActionErrorCode;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export type ActionResult<
  T extends Record<string, unknown> = Record<string, never>,
> = ({ ok: true } & T) | ActionFailure;

export function actionError(
  code: ActionErrorCode,
  error: string,
  fieldErrors?: Record<string, string[] | undefined>,
): ActionFailure {
  return fieldErrors !== undefined
    ? { ok: false, code, error, fieldErrors }
    : { ok: false, code, error };
}

// Shared Zod 4 validation-error projection for Server Actions.
export function validationFailure(
  error: z.ZodError,
  message = "Check the highlighted fields.",
): ActionFailure {
  const flattened = z.flattenError(error);
  return actionError("validation", message, flattened.fieldErrors);
}
