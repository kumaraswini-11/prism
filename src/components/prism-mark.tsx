import type { CSSProperties } from "react";

export function PrismMark({
  size = 24,
  className,
  style,
}: {
  size?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      style={style}
      aria-hidden="true"
    >
      <path
        d="M12 4.5L19.5 18H4.5L12 4.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M12 4.5L16.5 18"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeOpacity="0.65"
      />
      <path
        d="M8.5 12.25L18.5 14.5"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.45"
      />
    </svg>
  );
}
