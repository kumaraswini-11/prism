import type { FieldValues, UseFormReturn } from "react-hook-form";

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
  ) => Promise<{ error?: string } | { ok?: unknown } | undefined>,
  options?: { onSuccess?: (values: T) => void },
) {
  return async (values: T) => {
    const result = await action(values);
    if (result && "error" in result && result.error) {
      form.setError("root", { message: result.error });
      return;
    }
    form.reset();
    options?.onSuccess?.(values);
  };
}
