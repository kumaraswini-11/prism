import type { FieldValues, Path, UseFormReturn } from "react-hook-form";

// The one submit lifecycle for server-action forms, at the level where it
// actually lives — the form, not any container. Validation has already run
// through handleSubmit; a server-rejected submission surfaces at the form
// root (inline honesty — no toast for errors the user must act on), and
// success resets the form then hands control back to the caller (close a
// dialog, navigate, refocus — the container's business, not the form's).
export function actionSubmit<T extends FieldValues>(
  form: UseFormReturn<T>,
  action: (
    values: T,
  ) => Promise<
    | { error?: string; fieldErrors?: Record<string, string[] | undefined> }
    | { ok?: unknown }
    | undefined
  >,
  options?: { onSuccess?: (values: T) => void; keepValuesOnSuccess?: boolean },
) {
  return async (values: T) => {
    const result = await action(values);
    if (result && "error" in result && result.error) {
      const fieldErrors = result.fieldErrors ?? {};
      const entries = Object.entries(fieldErrors).filter(
        (entry): entry is [string, string[]] =>
          Array.isArray(entry[1]) && entry[1].length > 0,
      );
      for (const [field, messages] of entries) {
        form.setError(field as Path<T>, { message: messages[0] });
      }
      // Keep a root message when there are no field-specific errors — server
      // validation failures should never disappear silently.
      if (entries.length === 0) {
        form.setError("root", { message: result.error });
      }
      return;
    }
    form.reset(options?.keepValuesOnSuccess ? values : undefined);
    options?.onSuccess?.(values);
  };
}
