import type { ComponentProps } from "react";

import { Input } from "@/components/shadcn-ui/input";
import { cn } from "@/lib/utils";

// Auth forms standardize on h-9 inputs: auth screens are low-density focal
// UI, unlike the app interior where the preset's denser h-8 default fits.
export function AuthInput({
  className,
  ...props
}: ComponentProps<typeof Input>) {
  return <Input className={cn("h-9", className)} {...props} />;
}
