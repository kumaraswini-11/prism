"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import {
  changePasswordAction,
  reauthenticateAccountAction,
  revokeOtherSessionsAction,
  revokeSessionAction,
  updateProfileAction,
} from "@/app/settings/account/actions";
import { FormField } from "@/components/form-field";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/shadcn-ui/avatar";
import { Badge } from "@/components/shadcn-ui/badge";
import { Button } from "@/components/shadcn-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn-ui/dialog";
import { FieldError, FieldGroup } from "@/components/shadcn-ui/field";
import { Input } from "@/components/shadcn-ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/shadcn-ui/select";
import { Separator } from "@/components/shadcn-ui/separator";
import { toast } from "@/components/shadcn-ui/toast";
import { PasswordInput } from "@/features/auth/components/password-input";
import { useSettingsAction } from "@/features/settings/components/use-settings-action";
import {
  changePasswordSchema,
  profileSchema,
  reauthenticateSchema,
} from "@/features/settings/schemas";
import { actionSubmit } from "@/lib/action-submit";
import { signIn, signOut } from "@/lib/auth-client";
import { formatTimestampDateTime } from "@/lib/date";
import { getInitials } from "@/lib/utils";

export function ProfileForm({
  defaultValues,
  image,
}: {
  defaultValues: z.infer<typeof profileSchema>;
  image?: string | null;
}) {
  const form = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues,
  });
  const name = form.watch("name");
  const onSubmit = actionSubmit(form, updateProfileAction, {
    keepValuesOnSuccess: true,
  });
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit(onSubmit)}
      className="flex flex-col gap-5"
    >
      <div className="flex items-center gap-4 rounded-lg border border-dashed p-4">
        <Avatar className="size-16">
          {image ? <AvatarImage key={image} src={image} alt="" /> : null}
          <AvatarFallback className="text-lg">
            {getInitials(name)}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-sm font-medium">Profile photo</p>
          <p className="text-sm text-muted-foreground">
            Shown next to your issues, comments, and activity.
          </p>
        </div>
      </div>
      <FieldGroup>
        <FormField control={form.control} name="name" label="Name">
          {(field) => <Input {...field} autoComplete="name" />}
        </FormField>
      </FieldGroup>
      {form.formState.errors.root ? (
        <FieldError errors={[form.formState.errors.root]} />
      ) : null}
      <div>
        <Button
          type="submit"
          disabled={!form.formState.isDirty || form.formState.isSubmitting}
        >
          {form.formState.isSubmitting ? "Saving…" : "Save profile"}
        </Button>
      </div>
    </form>
  );
}

// Theme is a personal preference. next-themes currently persists it locally
// in this browser, so the copy is deliberately device-honest rather than
// pretending cross-device account synchronization exists.
export function AppearanceControl() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const value = mounted ? (theme ?? "system") : "system";
  return (
    <div className="flex max-w-sm flex-col gap-2">
      <Select
        value={value}
        disabled={!mounted}
        items={[
          { label: "System", value: "system" },
          { label: "Light", value: "light" },
          { label: "Dark", value: "dark" },
        ]}
        onValueChange={(next) => setTheme(next ?? "system")}
      >
        <SelectTrigger aria-label="Theme">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="system">System</SelectItem>
          <SelectItem value="light">Light</SelectItem>
          <SelectItem value="dark">Dark</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">
        Applies to this browser on this device. Toggle light/dark anytime with
        ⇧⌘L (Ctrl+Shift+L on Windows/Linux).
      </p>
    </div>
  );
}

export function PasswordChangeDialog() {
  const [open, setOpen] = useState(false);
  const form = useForm<z.infer<typeof changePasswordSchema>>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmNewPassword: "",
    },
  });
  const onSubmit = actionSubmit(form, changePasswordAction, {
    onSuccess: () => {
      setOpen(false);
      toast.add({
        title: "Password changed",
        description:
          "Other devices have been signed out. You are still signed in on this device.",
        type: "success",
      });
    },
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) form.reset();
      }}
    >
      <DialogTrigger
        render={
          <Button type="button" variant="outline">
            Change password
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Change password</DialogTitle>
          <DialogDescription>
            Enter your current password, then choose a new password. Other
            devices will be signed out. This device stays signed in.
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-4"
        >
          <FieldGroup>
            <FormField
              control={form.control}
              name="currentPassword"
              label="Current password"
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="current-password" />
              )}
            </FormField>
            <FormField
              control={form.control}
              name="newPassword"
              label="New password"
              description="Use at least 8 characters."
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="new-password" />
              )}
            </FormField>
            <FormField
              control={form.control}
              name="confirmNewPassword"
              label="Confirm new password"
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="new-password" />
              )}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={form.formState.isSubmitting}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Changing…" : "Change password"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function SessionReauthentication({
  hasCredentialAccount,
  hasGoogleAccount,
  hasMfa,
}: {
  hasCredentialAccount: boolean;
  hasGoogleAccount: boolean;
  hasMfa: boolean;
}) {
  const router = useRouter();
  const form = useForm<z.infer<typeof reauthenticateSchema>>({
    resolver: zodResolver(reauthenticateSchema),

    defaultValues: { password: "" },
  });
  const [isGooglePending, setIsGooglePending] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isFreshSignInPending, setIsFreshSignInPending] = useState(false);
  const onSubmit = actionSubmit(form, reauthenticateAccountAction);

  async function signInAgain() {
    setIsFreshSignInPending(true);
    try {
      const { error } = await signOut();
      if (error) {
        setIsFreshSignInPending(false);
        toast.add({
          title: "Could not sign out",
          description: error.message ?? "Try again.",
          type: "error",
        });
        return;
      }
    } catch {
      setIsFreshSignInPending(false);
      toast.add({
        title: "Could not sign out",
        description: "Network error — try again.",
        type: "error",
      });
      return;
    }
    const callbackUrl = `${window.location.pathname}${window.location.search}`;
    router.push(
      `/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}` as Parameters<
        typeof router.push
      >[0],
    );
    router.refresh();
  }

  async function continueWithGoogle() {
    setIsGooglePending(true);
    setGoogleError(null);
    const { error } = await signIn.social({
      provider: "google",
      callbackURL: window.location.href,
    });
    if (error) {
      setGoogleError(error.message ?? "Could not continue with Google.");
      setIsGooglePending(false);
    }
  }

  return (
    <div className="rounded-lg border border-dashed p-4">
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium">Confirm your sign-in to continue</p>
        <p className="text-sm text-muted-foreground">
          For security, active sign-ins are visible only after a recent sign-in
          confirmation.
        </p>
      </div>
      {hasCredentialAccount && hasMfa ? (
        <div className="mt-4 flex max-w-md flex-col gap-3 rounded-md bg-muted/50 p-3">
          <p className="text-sm text-muted-foreground">
            Multi-factor authentication is enabled. To refresh this session,
            sign out and complete the password and authenticator sign-in flow
            again. You will return here afterward.
          </p>
          <div>
            <Button
              type="button"
              variant="outline"
              disabled={isFreshSignInPending}
              onClick={signInAgain}
            >
              {isFreshSignInPending ? "Signing out…" : "Sign in again"}
            </Button>
          </div>
        </div>
      ) : null}
      {hasCredentialAccount && !hasMfa ? (
        <form
          noValidate
          onSubmit={form.handleSubmit(onSubmit)}
          className="mt-4 flex max-w-sm flex-col gap-4"
        >
          <FieldGroup>
            <FormField
              control={form.control}
              name="password"
              label="Current password"
            >
              {(field) => (
                <PasswordInput {...field} autoComplete="current-password" />
              )}
            </FormField>
          </FieldGroup>
          {form.formState.errors.root ? (
            <FieldError errors={[form.formState.errors.root]} />
          ) : null}
          <div>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? "Confirming…" : "Confirm password"}
            </Button>
          </div>
        </form>
      ) : null}
      {hasCredentialAccount && hasGoogleAccount ? (
        <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
          <Separator className="flex-1" />
          <span>or</span>
          <Separator className="flex-1" />
        </div>
      ) : null}
      {hasGoogleAccount ? (
        <div className="mt-4 flex flex-col gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={isGooglePending}
            onClick={continueWithGoogle}
          >
            {isGooglePending ? "Opening Google…" : "Continue with Google"}
          </Button>
          {googleError ? (
            <p role="alert" className="text-sm text-destructive">
              {googleError}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function describeUserAgent(userAgent: string | null | undefined) {
  if (!userAgent) return "Unknown device";
  const browser = userAgent.includes("Edg/")
    ? "Edge"
    : userAgent.includes("Firefox/")
      ? "Firefox"
      : userAgent.includes("Chrome/")
        ? "Chrome"
        : userAgent.includes("Safari/")
          ? "Safari"
          : "Web browser";
  const os = userAgent.includes("Windows")
    ? "Windows"
    : userAgent.includes("Mac OS")
      ? "macOS"
      : userAgent.includes("Android")
        ? "Android"
        : userAgent.includes("iPhone") || userAgent.includes("iPad")
          ? "iOS"
          : userAgent.includes("Linux")
            ? "Linux"
            : "Unknown OS";
  return `${os} / ${browser}`;
}

type AccountSession = {
  id: string;
  userAgent?: string | null;
  ipAddress?: string | null;
  createdAt: Date;
  isCurrent: boolean;
};

function meaningfulIpAddress(ipAddress: string | null | undefined) {
  if (!ipAddress) return null;
  const hexadecimal = ipAddress.toLowerCase().replace(/:/g, "");
  // Unspecified and loopback addresses are local development artifacts, not
  // useful security signals.
  if (/^0+$/.test(hexadecimal) || /^0+1$/.test(hexadecimal)) return null;
  return ipAddress;
}

function SessionRow({
  session,
  disabled,
  onRevoke,
}: {
  session: AccountSession;
  disabled: boolean;
  onRevoke?: () => void;
}) {
  const ipAddress = meaningfulIpAddress(session.ipAddress);
  return (
    <li className="flex items-center justify-between gap-3 p-3 text-sm">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium">
            {describeUserAgent(session.userAgent)}
          </p>
          {session.isCurrent ? (
            <Badge variant="secondary">Active now</Badge>
          ) : null}
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {ipAddress ? `${ipAddress} — signed in ` : "Signed in "}
          {formatTimestampDateTime(session.createdAt)}
        </p>
      </div>
      {!session.isCurrent && onRevoke ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={onRevoke}
        >
          Revoke
        </Button>
      ) : null}
    </li>
  );
}

export function SessionControls({ sessions }: { sessions: AccountSession[] }) {
  const {
    error: revokeError,
    isPending: isRevoking,
    run: runRevoke,
  } = useSettingsAction();
  const {
    error: revokeAllError,
    isPending: isRevokingAll,
    run: runRevokeAll,
  } = useSettingsAction();
  const [confirmingRevokeAll, setConfirmingRevokeAll] = useState(false);
  const current = sessions.find((session) => session.isCurrent);
  const others = sessions.filter((session) => !session.isCurrent);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Current session</p>
        <ul className="rounded-md border">
          {current ? (
            <SessionRow session={current} disabled={isRevoking} />
          ) : (
            <li className="p-3 text-sm text-muted-foreground">
              This device could not be identified.
            </li>
          )}
        </ul>
      </div>
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">Other sessions</p>
        {others.length === 0 ? (
          <p className="rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground">
            No other devices are signed in.
          </p>
        ) : (
          <ul className="divide-y rounded-md border">
            {others.map((session) => (
              <SessionRow
                key={session.id}
                session={session}
                disabled={isRevoking}
                onRevoke={() =>
                  runRevoke(() => revokeSessionAction(session.id))
                }
              />
            ))}
          </ul>
        )}
      </div>
      {others.length > 0 ? (
        <div>
          <Button
            type="button"
            variant="outline"
            disabled={isRevokingAll}
            onClick={() => setConfirmingRevokeAll(true)}
          >
            Revoke all other sessions
          </Button>
        </div>
      ) : null}
      <Dialog open={confirmingRevokeAll} onOpenChange={setConfirmingRevokeAll}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Revoke all other sessions?</DialogTitle>
            <DialogDescription>
              Every other device will be signed out immediately. This device
              stays signed in, and the other devices can sign in again later.
            </DialogDescription>
          </DialogHeader>
          {revokeAllError ? (
            <p role="alert" className="text-sm text-destructive">
              {revokeAllError}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRevokingAll}
              onClick={() => setConfirmingRevokeAll(false)}
            >
              Keep sessions
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isRevokingAll}
              onClick={() =>
                runRevokeAll(revokeOtherSessionsAction, () =>
                  setConfirmingRevokeAll(false),
                )
              }
            >
              {isRevokingAll ? "Revoking…" : "Revoke other sessions"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      {revokeError ? (
        <p role="alert" className="text-sm text-destructive">
          {revokeError}
        </p>
      ) : null}
    </div>
  );
}
