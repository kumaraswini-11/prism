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

type ControlProps<
  T extends FieldValues,
  N extends FieldPath<T>,
> = ControllerRenderProps<T, N> & {
  id: string;
  "aria-invalid": boolean;
  "aria-describedby"?: string;
};

// Bridge between react-hook-form and the Field primitives: the hint is
// announced while valid and the error replaces it while invalid, so
// assistive technology hears exactly one relevant message in context.
export function AuthFormField<T extends FieldValues, N extends FieldPath<T>>({
  control,
  name,
  label,
  description,
  labelAside,
  children,
}: {
  control: Control<T>;
  name: N;
  label: string;
  description?: string;
  labelAside?: ReactNode;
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
          <Field data-invalid={fieldState.invalid}>
            <div className="flex items-center justify-between gap-2">
              <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
              {labelAside}
            </div>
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
