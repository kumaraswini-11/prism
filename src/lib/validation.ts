import { z } from "zod";

import {
  type EntityColorName,
  type EntityIconName,
  isEntityColor,
  isEntityIcon,
} from "@/lib/entity-icon";

// Shared runtime validation primitives — single source of truth across
// feature schemas and Server Actions so rules never drift.

export const idSchema = z.string().trim().min(1).max(128);

export const hexColorSchema = z
  .string()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Choose a valid hex color.");

export const orderKeySchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9A-Za-z]+$/, "Invalid ordering key.");

// Calendar-aware ISO date (YYYY-MM-DD) — rejects impossible dates like
// 2026-02-31 that a plain regex accepts and Postgres rejects with 22008.
export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date")
  .refine((value) => {
    const year = Number(value.slice(0, 4));
    const month = Number(value.slice(5, 7));
    const day = Number(value.slice(8, 10));
    if (month < 1 || month > 12) return false;
    const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    const monthLengths = [
      31,
      leap ? 29 : 28,
      31,
      30,
      31,
      30,
      31,
      31,
      30,
      31,
      30,
      31,
    ] as const;
    return day >= 1 && day <= (monthLengths[month - 1] ?? 0);
  }, "Enter a valid date");

// Closed-world validated against the entity-icon vocabulary.
// z.custom keeps input/output types identical for react-hook-form resolvers.
export const entityIconSchema = z
  .custom<EntityIconName>(
    (value) => typeof value === "string" && isEntityIcon(value),
    "Choose an icon from the set",
  )
  .nullable()
  .optional();

export const entityColorSchema = z
  .custom<EntityColorName>(
    (value) => typeof value === "string" && isEntityColor(value),
    "Choose a color from the set",
  )
  .nullable()
  .optional();

// Canonical max length aligned with Better Auth's built-in default (128).
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

export const passwordPolicySchema = z
  .string()
  .min(
    PASSWORD_MIN_LENGTH,
    `Must be at least ${PASSWORD_MIN_LENGTH} characters`,
  )
  .max(
    PASSWORD_MAX_LENGTH,
    `Must be at most ${PASSWORD_MAX_LENGTH} characters`,
  );

// Saved views store query strings only (must start with `?`). Prevents path
// traversal or scheme injection when concatenated onto a base route.
export const savedViewQuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine(
    (value) =>
      value.startsWith("?") &&
      !value.startsWith("//") &&
      !value.includes("\\") &&
      !/[\r\n]/.test(value),
    "Invalid view query.",
  );

// PostgreSQL signed 32-bit integer upper bound for team issue/cycle numbers.
export const PG_INT4_MAX = 2_147_483_647;
