"use client";

import { CircleUserRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { GenericAvatar } from "@/components/generic-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/shadcn-ui/dropdown-menu";
import { SidebarIdentityTrigger } from "@/features/workspace/components/sidebar-identity-trigger";
import { useIsMobile } from "@/hooks/use-mobile";
import { signOut } from "@/lib/auth-client";

type UserMenuProps = {
  name: string;
  email: string;
  image?: string | null;
  workspaceSlug: string;
};

// The identity section at the sidebar foot — the Linear pattern. Sign-out
// lives here permanently; the standalone SignOutButton stays for the
// onboarding surface where no shell exists.
export function UserMenu({ name, email, image, workspaceSlug }: UserMenuProps) {
  const router = useRouter();
  const isMobile = useIsMobile();
  const [signingOut, setSigningOut] = useState(false);
  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/sign-in");
      router.refresh();
    } catch {
      // A failed sign-out leaves the session alive — the honest state is
      // the control back in reach, not a spinner frozen mid-sentence.
      setSigningOut(false);
    }
  }

  return (
    <DropdownMenu>
      <SidebarIdentityTrigger
        label="Account menu"
        tooltip={name}
        visual={
          <GenericAvatar
            name={name}
            src={image ?? undefined}
            className="size-6"
          />
        }
      >
        <span className="block truncate text-sm font-medium">{name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {email}
        </span>
      </SidebarIdentityTrigger>
      <DropdownMenuContent
        side={isMobile ? "bottom" : "right"}
        align="end"
        sideOffset={8}
        className="w-64"
      >
        <DropdownMenuItem
          onClick={() =>
            router.push(
              `/settings/account/profile?from=${encodeURIComponent(workspaceSlug)}` as Parameters<
                typeof router.push
              >[0],
            )
          }
        >
          <CircleUserRound className="size-4" aria-hidden />
          Account settings
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut} disabled={signingOut}>
          <LogOut className="size-4" aria-hidden />
          {signingOut ? "Signing out…" : "Sign out"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
