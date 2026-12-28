import { z } from "zod";

// Shared Zod 4 validation-error projection for Server Actions.
export function validationFailure(
  error: z.ZodError,
  message = "Check the highlighted fields.",
) {
  const flattened = z.flattenError(error);
  return {
    error: message,
    fieldErrors: flattened.fieldErrors,
  };
}
