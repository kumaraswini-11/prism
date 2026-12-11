"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/shadcn-ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/shadcn-ui/card";
import { Checkbox } from "@/components/shadcn-ui/checkbox";
import { Input } from "@/components/shadcn-ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/shadcn-ui/input-otp";
import { Label } from "@/components/shadcn-ui/label";
import { consumeTwoFactorCallbackPath } from "@/lib/auth-callback";
import { twoFactor } from "@/lib/auth-client";

export function TwoFactorForm() {
  const router = useRouter();
  const [mode, setMode] = useState<"totp" | "backup">("totp");
  const [code, setCode] = useState("");
  const [backupCode, setBackupCode] = useState("");
  const [trustDevice, setTrustDevice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    setError(null);
    const result =
      mode === "totp"
        ? await twoFactor.verifyTotp({ code, trustDevice })
        : await twoFactor.verifyBackupCode({
            code: backupCode.trim(),
            trustDevice,
          });
    setPending(false);
    if (result.error) {
      setError(
        result.error.message ||
          (mode === "totp"
            ? "That authentication code did not match."
            : "That backup code did not match."),
      );
      return;
    }
    router.push(
      consumeTwoFactorCallbackPath() as Parameters<typeof router.push>[0],
    );
    router.refresh();
  }

  const canSubmit =
    !pending &&
    (mode === "totp" ? code.length === 6 : backupCode.trim().length > 0);

  return (
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <CardTitle className="text-xl">
          <h1>Two-factor authentication</h1>
        </CardTitle>
        <CardDescription>
          {mode === "totp"
            ? "Enter the six-digit code from your authenticator app."
            : "Enter one of your single-use backup codes."}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (canSubmit) void submit();
          }}
          className="flex flex-col gap-5"
        >
          {mode === "totp" ? (
            <div className="flex justify-center">
              <InputOTP
                maxLength={6}
                value={code}
                onChange={setCode}
                inputMode="numeric"
                autoComplete="one-time-code"
                aria-label="Authenticator code"
              >
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot
                      key={`signin-totp-${index}`}
                      index={index}
                      className="size-10"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <label htmlFor="backup-code" className="text-sm font-medium">
                Backup code
              </label>
              <Input
                id="backup-code"
                value={backupCode}
                onChange={(event) => setBackupCode(event.target.value)}
                autoComplete="off"
                placeholder="Enter a backup code"
              />
            </div>
          )}

          <Label className="font-normal">
            <Checkbox
              checked={trustDevice}
              onCheckedChange={(checked) => setTrustDevice(checked === true)}
            />
            <span>Trust this device for 30 days</span>
          </Label>

          {error ? (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <Button type="submit" className="w-full" disabled={!canSubmit}>
            {pending ? "Verifying…" : "Verify and sign in"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex-col gap-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setError(null);
            setMode(mode === "totp" ? "backup" : "totp");
          }}
        >
          {mode === "totp" ? "Use a backup code" : "Use an authenticator code"}
        </Button>
        <p className="text-center text-sm text-muted-foreground">
          Need to sign in differently?{" "}
          <Link
            href="/sign-in"
            className="font-medium text-primary underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
