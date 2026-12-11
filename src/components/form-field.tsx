"use client";

import type { ReactNode } from "react";
import {
  type Control,
  Controller,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
} from "react-hook-form";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/shadcn-ui/field";
import { cn } from "@/lib/utils";

type ControlProps<
  T extends FieldValues,
  N extends FieldPath<T>,
> = ControllerRenderProps<T, N> & {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

// The one form-field composition: react-hook-form Controller bridged into
// the Field primitives with correct assistive wiring — the hint is
// announced while valid and the error replaces it while invalid, so AT
// hears exactly one relevant message in context. Proven as AuthFormField
// inside the auth feature before promotion; the only thing auth-specific
// about it was ever the name.
//
// Labels are visible by default; labelSrOnly serves the deliberately
// chromeless creation-dialog language (placeholder-driven inputs still
// announce properly). Fields with no error chrome of their own — bare
// textareas, compact toolbar selects — are a different intentional
// pattern and compose the primitives directly, per the EmptyState rule.
export function FormField<T extends FieldValues, N extends FieldPath<T>>({
  control,
  name,
  label,
  labelSrOnly = false,
  description,
  labelAside,
  className,
  children,
}: {
  control: Control<T>;
  name: N;
  label: string;
  labelSrOnly?: boolean;
  description?: ReactNode;
  labelAside?: ReactNode;
  className?: string;
  children: (props: ControlProps<T, N>) => ReactNode;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const descriptionId = description
          ? `${field.name}-description`
          : undefined;
        const errorId = `${field.name}-error`;
        const describedBy = fieldState.invalid ? errorId : descriptionId;

        return (
          <Field data-invalid={fieldState.invalid} className={className}>
            {labelSrOnly && !labelAside ? (
              <FieldLabel htmlFor={field.name} className="sr-only">
                {label}
              </FieldLabel>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <FieldLabel
                  htmlFor={field.name}
                  className={cn(labelSrOnly && "sr-only")}
                >
                  {label}
                </FieldLabel>
                {labelAside}
              </div>
            )}
            {children({
              ...field,
              id: field.name,
              "aria-invalid": fieldState.invalid,
              "aria-describedby": describedBy,
            })}
            {description && !fieldState.invalid ? (
              <FieldDescription id={descriptionId}>
                {description}
              </FieldDescription>
            ) : null}
            {fieldState.invalid ? (
              <FieldError id={errorId} errors={[fieldState.error]} />
            ) : null}
          </Field>
        );
      }}
    />
  );
}
