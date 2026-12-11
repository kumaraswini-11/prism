"use client";

import { Check, Copy, ScanLine } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import QRCode from "react-qr-code";

import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import { Checkbox } from "@/components/shadcn-ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { Input } from "@/components/shadcn-ui/input";
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/shadcn-ui/input-otp";
import { Label } from "@/components/shadcn-ui/label";
import { toast } from "@/components/shadcn-ui/toast";
import { twoFactor } from "@/lib/auth-client";

type MfaStep =
  | "password"
  | "setup"
  | "backup"
  | "manage"
  | "regenerate-password"
  | "disable";

function setupKeyFromTotpURI(totpURI: string) {
  try {
    return new URL(totpURI).searchParams.get("secret") ?? "";
  } catch {
    return "";
  }
}

function errorMessage(
  error: { message?: string } | null | undefined,
  fallback: string,
) {
  return error?.message || fallback;
}

function PasswordStep({
  title,
  description,
  submitLabel,
  pending,
  error,
  onSubmit,
}: {
  title: string;
  description: string;
  submitLabel: string;
  pending: boolean;
  error: string | null;
  onSubmit: (password: string) => void;
}) {
  const [password, setPassword] = useState("");
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (password && !pending) onSubmit(password);
      }}
    >
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="mfa-password" className="text-sm font-medium">
          Current password
        </label>
        <Input
          id="mfa-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      <DialogFooter>
        <Button type="submit" disabled={!password || pending}>
          {pending ? "Checking…" : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

function BackupCodes({
  codes,
  onFinish,
  finishLabel = "Finish setup",
}: {
  codes: string[];
  onFinish: () => void;
  finishLabel?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  async function copyCodes() {
    await navigator.clipboard.writeText(codes.join("\n"));
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm font-medium">Save your backup codes</p>
        <p className="text-sm text-muted-foreground">
          Each code can be used once if you lose access to your authenticator
          app. These codes are shown once and stored encrypted.
        </p>
      </div>
      <ul className="grid grid-cols-1 gap-2 rounded-md border p-3 font-mono text-sm sm:grid-cols-2">
        {codes.map((code) => (
          <li key={code} className="rounded bg-muted px-2 py-1 text-center">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" size="sm" onClick={copyCodes}>
          {copied ? "Copied" : "Copy codes"}
        </Button>
        <Label className="font-normal">
          <Checkbox
            checked={saved}
            onCheckedChange={(checked) => setSaved(checked === true)}
          />
          <span>I saved these codes in a safe place</span>
        </Label>
      </div>
      <DialogFooter>
        <Button type="button" disabled={!saved} onClick={onFinish}>
          {finishLabel}
        </Button>
      </DialogFooter>
    </div>
  );
}

function TotpSetupStep({
  totpURI,
  pending,
  error,
  onVerified,
}: {
  totpURI: string;
  pending: boolean;
  error: string | null;
  onVerified: (code: string) => void;
}) {
  const [showKey, setShowKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const setupKey = setupKeyFromTotpURI(totpURI);

  async function copyKey() {
    try {
      await navigator.clipboard.writeText(setupKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      toast.add({ title: "Could not copy setup key", type: "error" });
    }
  }

  return (
    <form
      className="flex flex-col gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (code.length === 6 && !pending) onVerified(code);
      }}
    >
      <div>
        <p className="text-sm font-medium">Scan the QR code</p>
        <p className="text-sm text-muted-foreground">
          Use an authenticator app such as 1Password, Google Authenticator, or
          Microsoft Authenticator.
        </p>
      </div>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="w-fit rounded-md border bg-white p-3">
          <QRCode
            value={totpURI}
            size={128}
            aria-label="QR code for authenticator setup"
          />
        </div>
        <div className="flex flex-col gap-2 text-sm">
          {showKey ? (
            <>
              <div className="flex items-center gap-2">
                <span className="font-medium">Setup key</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={copyKey}
                  aria-label="Copy setup key"
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </div>
              <code className="rounded-md bg-muted px-2 py-1 text-xs break-all">
                {setupKey}
              </code>
            </>
          ) : (
            <>
              <p className="text-muted-foreground">Can't scan the code?</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowKey(true)}
              >
                View setup key
              </Button>
            </>
          )}
        </div>
      </div>
      <div className="flex flex-col gap-3 border-t pt-4">
        <div>
          <p className="text-sm font-medium">Then enter the code</p>
          <p className="text-xs text-muted-foreground">
            Enter the current six-digit code from your authenticator app.
          </p>
        </div>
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
                key={`totp-slot-${index}`}
                index={index}
                className="size-10"
              />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" disabled={code.length !== 6 || pending}>
            {pending ? "Verifying…" : "Verify code"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function MfaControls({
  enabled,
  hasCredentialAccount,
}: {
  enabled: boolean;
  hasCredentialAccount: boolean;
}) {
  const router = useRouter();
  const [enabledState, setEnabledState] = useState(enabled);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<MfaStep>(enabled ? "manage" : "password");

  useEffect(() => {
    setEnabledState(enabled);
  }, [enabled]);
  const [totpURI, setTotpURI] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [backupFlow, setBackupFlow] = useState<"enrollment" | "regeneration">(
    "enrollment",
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function reset(nextEnabled = enabledState) {
    setStep(nextEnabled ? "manage" : "password");
    setTotpURI("");
    setBackupCodes([]);
    setError(null);
    setPending(false);
  }

  function finish(message: string, nextEnabled: boolean) {
    setEnabledState(nextEnabled);
    setOpen(false);
    reset(nextEnabled);
    router.refresh();
    toast.add({ title: message, type: "success" });
  }

  async function enable(password: string) {
    setPending(true);
    setError(null);
    const { data, error: enableError } = await twoFactor.enable({ password });
    setPending(false);
    if (enableError) {
      setError(errorMessage(enableError, "Could not start MFA setup."));
      return;
    }
    if (data?.method !== "totp" || !data.totpURI || !data.backupCodes) {
      setError("The authenticator setup response was incomplete.");
      return;
    }
    setTotpURI(data.totpURI);
    setBackupCodes(data.backupCodes);
    setStep("setup");
  }

  async function verifySetup(code: string) {
    setPending(true);
    setError(null);
    const { error: verifyError } = await twoFactor.verifyTotp({ code });
    setPending(false);
    if (verifyError) {
      setError(
        errorMessage(verifyError, "That code did not match. Try again."),
      );
      return;
    }
    setBackupFlow("enrollment");
    setStep("backup");
    router.refresh();
  }

  async function regenerate(password: string) {
    setPending(true);
    setError(null);
    const { data, error: regenerateError } =
      await twoFactor.generateBackupCodes({ password });
    setPending(false);
    if (regenerateError) {
      setError(
        errorMessage(regenerateError, "Could not regenerate backup codes."),
      );
      return;
    }
    if (!data?.backupCodes?.length) {
      setError("The backup-code response was incomplete.");
      return;
    }
    setBackupCodes(data.backupCodes);
    setBackupFlow("regeneration");
    setStep("backup");
  }

  async function disable(password: string) {
    setPending(true);
    setError(null);
    const { error: disableError } = await twoFactor.disable({ password });
    setPending(false);
    if (disableError) {
      setError(errorMessage(disableError, "Could not disable MFA."));
      return;
    }
    finish("Multi-factor authentication disabled", false);
  }

  const actionLabel = enabledState ? "Manage MFA" : "Enable MFA";

  return (
    <section className="flex flex-col gap-3 rounded-lg border p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-medium">Multi-factor authentication</h3>
            {enabledState ? (
              <Badge variant="secondary">Enabled</Badge>
            ) : (
              <Badge variant="outline">Off</Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {hasCredentialAccount
              ? "Add a second verification step when signing in with a password."
              : "MFA currently protects password sign-in. This account signs in with its connected provider."}
          </p>
        </div>
        {hasCredentialAccount ? (
          <Dialog
            open={open}
            onOpenChange={(next) => {
              setOpen(next);
              if (!next) reset();
              else setStep(enabledState ? "manage" : "password");
            }}
          >
            <DialogTrigger
              render={
                <Button type="button" variant="outline" size="sm">
                  {actionLabel}
                </Button>
              }
            />
            <DialogContent className="sm:max-w-lg">
              <DialogHeader>
                <DialogTitle>
                  {enabledState
                    ? "Manage multi-factor authentication"
                    : "Set up multi-factor authentication"}
                </DialogTitle>
                <DialogDescription>
                  Authenticator-app verification and single-use recovery codes.
                </DialogDescription>
              </DialogHeader>

              {step === "password" ? (
                <PasswordStep
                  title="Confirm your password"
                  description="Before creating the authenticator secret, confirm that this is still you."
                  submitLabel="Continue"
                  pending={pending}
                  error={error}
                  onSubmit={enable}
                />
              ) : null}

              {step === "setup" ? (
                <TotpSetupStep
                  totpURI={totpURI}
                  pending={pending}
                  error={error}
                  onVerified={verifySetup}
                />
              ) : null}

              {step === "backup" ? (
                <BackupCodes
                  codes={backupCodes}
                  finishLabel={
                    backupFlow === "regeneration" ? "Done" : "Finish setup"
                  }
                  onFinish={() =>
                    finish(
                      backupFlow === "regeneration"
                        ? "Backup codes regenerated"
                        : "Multi-factor authentication enabled",
                      true,
                    )
                  }
                />
              ) : null}

              {step === "manage" ? (
                <div className="flex flex-col gap-3">
                  <button
                    type="button"
                    className="rounded-lg border p-4 text-left transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                    onClick={() => {
                      setError(null);
                      setStep("regenerate-password");
                    }}
                  >
                    <p className="text-sm font-medium">
                      Regenerate backup codes
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Invalidate existing backup codes and create a new set.
                    </p>
                  </button>
                  <button
                    type="button"
                    className="rounded-lg border border-destructive/30 p-4 text-left transition-colors hover:bg-destructive/10 focus-visible:ring-2 focus-visible:ring-destructive/50 focus-visible:outline-none"
                    onClick={() => {
                      setError(null);
                      setStep("disable");
                    }}
                  >
                    <p className="text-sm font-medium text-destructive">
                      Disable MFA
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Password sign-in will no longer require an authenticator
                      code.
                    </p>
                  </button>
                </div>
              ) : null}

              {step === "regenerate-password" ? (
                <PasswordStep
                  title="Regenerate backup codes"
                  description="Confirm your password. Existing backup codes will stop working immediately."
                  submitLabel="Regenerate codes"
                  pending={pending}
                  error={error}
                  onSubmit={regenerate}
                />
              ) : null}

              {step === "disable" ? (
                <PasswordStep
                  title="Disable multi-factor authentication"
                  description="Confirm your password to disable MFA for password sign-in."
                  submitLabel="Disable MFA"
                  pending={pending}
                  error={error}
                  onSubmit={disable}
                />
              ) : null}
            </DialogContent>
          </Dialog>
        ) : null}
      </div>
      {enabledState ? (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <ScanLine className="size-3.5" aria-hidden />
          Authenticator app codes are required for password sign-in.
        </div>
      ) : null}
    </section>
  );
}
