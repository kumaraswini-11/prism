import { z } from "zod";

import { PASSWORD_MAX_LENGTH, passwordPolicySchema } from "@/lib/validation";

export const signInSchema = z.object({
  email: z.email(),
  password: z
    .string()
    .min(1, "Password is required")
    .max(
      PASSWORD_MAX_LENGTH,
      `Must be at most ${PASSWORD_MAX_LENGTH} characters`,
    ),
});

export const signUpSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(80),
  email: z.email(),
  password: passwordPolicySchema,
});

export type SignInValues = z.infer<typeof signInSchema>;
export type SignUpValues = z.infer<typeof signUpSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email(),
});

export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: passwordPolicySchema,
    confirmPassword: z
      .string()
      .min(1, "Confirm your password")
      .max(PASSWORD_MAX_LENGTH),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });

export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>;
