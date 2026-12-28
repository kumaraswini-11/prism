import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/shadcn-ui/avatar";
import { cn, getInitials } from "@/lib/utils";

type GenericAvatarSize = "xs" | "sm" | "default" | "lg";

type GenericAvatarProps = {
  /** Full name or handle used to derive initials (e.g. "maya.ui" → "MU") */
  name: string;
  /** Optional image URL — falls back to initials when absent/failed */
  src?: string;
  /** Scales both the circle and its fallback initials together */
  size?: GenericAvatarSize;
  className?: string;
  fallbackClassName?: string;
  /** Decorative by default — set false when the avatar conveys meaning */
  decorative?: boolean;
};

const SIZE_CLASSES: Record<
  GenericAvatarSize,
  { root: string; fallback: string; primitive: "sm" | "default" | "lg" }
> = {
  xs: {
    root: "size-5",
    fallback: "text-10 leading-none tracking-tight",
    primitive: "sm",
  },
  sm: {
    root: "",
    fallback: "text-10 leading-none",
    primitive: "sm",
  },
  default: {
    root: "",
    fallback: "text-xs",
    primitive: "default",
  },
  lg: {
    root: "",
    fallback: "text-sm",
    primitive: "lg",
  },
};

export function GenericAvatar({
  name,
  src,
  size = "default",
  className,
  fallbackClassName,
  decorative = true,
}: GenericAvatarProps) {
  const sizing = SIZE_CLASSES[size];
  return (
    <Avatar
      size={sizing.primitive}
      aria-hidden={decorative || undefined}
      className={cn("shrink-0", sizing.root, className)}
    >
      {src ? <AvatarImage src={src} alt={name} /> : null}
      <AvatarFallback
        className={cn(
          "bg-muted font-semibold uppercase",
          sizing.fallback,
          fallbackClassName,
        )}
      >
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}
