"use client";

import { ChevronsUpDown, CircleUserRound, LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { GenericAvatar } from "@/components/generic-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn-ui/dropdown-menu";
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
      <DropdownMenuTrigger
        className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left outline-hidden group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="Account menu"
      >
        <GenericAvatar
          name={name}
          src={image ?? undefined}
          className="group-data-[collapsible=icon]:size-7"
        />
        <span className="min-w-0 flex-1 group-data-[collapsible=icon]:hidden">
          <span className="block truncate text-sm font-medium">{name}</span>
          <span className="block truncate text-xs text-muted-foreground">
            {email}
          </span>
        </span>
        <ChevronsUpDown
          className="size-4 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
          aria-hidden
        />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        side="right"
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
