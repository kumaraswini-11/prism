import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/shadcn-ui/avatar";
import { cn, getInitials } from "@/lib/utils";

type GenericAvatarProps = {
  /** Full name or handle used to derive initials (e.g. "maya.ui" → "MU") */
  name: string;
  /** Optional image URL — falls back to initials when absent/failed */
  src?: string;
  className?: string;
  fallbackClassName?: string;
  /** Decorative by default — set false when the avatar conveys meaning */
  decorative?: boolean;
};

export function GenericAvatar({
  name,
  src,
  className,
  fallbackClassName,
  decorative = true,
}: GenericAvatarProps) {
  return (
    <Avatar
      aria-hidden={decorative || undefined}
      className={cn("size-8 shrink-0 border", className)}
    >
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback
        className={cn(
          "bg-muted text-10! font-semibold uppercase",
          fallbackClassName,
        )}
      >
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
