"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

// Thin client boundary — the root layout is a server component and
// next-themes is client state. suppressHydrationWarning on <html> (already
// present) covers the class flip; the .dark CSS variables in globals.css
// do the rest.
export function ThemeProvider({
  children,
  ...props
}: ComponentProps<typeof NextThemesProvider>) {
  return <NextThemesProvider {...props}>{children}</NextThemesProvider>;
}
