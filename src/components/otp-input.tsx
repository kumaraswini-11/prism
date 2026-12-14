"use client";

import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/shadcn-ui/input-otp";

// The one six-digit one-time-code input — TOTP enrollment and verification
// share the exact same chrome: numeric keyboard on mobile, the one-time-code
// autocomplete contract (what password managers and iOS autofill key on),
// and six equal slots. Extracted when the second consumer copied the first.
export function Otp6Input({
  value,
  onChange,
  ariaLabel = "Authenticator code",
}: {
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
}) {
  return (
    <InputOTP
      maxLength={6}
      value={value}
      onChange={onChange}
      inputMode="numeric"
      autoComplete="one-time-code"
      aria-label={ariaLabel}
    >
      <InputOTPGroup>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <InputOTPSlot
            key={`otp-slot-${index}`}
            index={index}
            className="size-10"
          />
        ))}
      </InputOTPGroup>
    </InputOTP>
  );
}
