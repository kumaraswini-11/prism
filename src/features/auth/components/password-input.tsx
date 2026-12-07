"use client";

import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/shadcn-ui/input-group";

// Password input with a visibility toggle. Uses InputGroup composition —
// placing a Button adjacent to an Input with custom positioning is the
// documented anti-pattern, so the addon slot owns the toggle instead.
export function PasswordInput({
  autoComplete,
  ...props
}: Omit<ComponentProps<typeof InputGroupInput>, "type"> & {
  autoComplete: "current-password" | "new-password";
}) {
  const [visible, setVisible] = useState(false);

  return (
    <InputGroup className="h-9">
      <InputGroupInput
        {...props}
        required
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
