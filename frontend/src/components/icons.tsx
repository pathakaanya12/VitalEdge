/** Shared Lucide-style outline icons for Studio + Landing CTAs. */

export const ICON_STROKE = 1.5;

/** Person + time + add — age progression metaphor (matches Studio nav). */
export function AgeProgressIcon({
  className,
  strokeWidth = ICON_STROKE,
}: {
  className?: string;
  strokeWidth?: number | string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx="9" cy="7.5" r="3" />
      <path d="M3.5 19.5c0-3.2 2.5-5.5 5.5-5.5s5.5 2.3 5.5 5.5" />
      <path d="M15.5 4.5a5.5 5.5 0 0 1 4 9.2" />
      <path d="M18 8.5v2.2l1.4.8" />
      <circle cx="18.5" cy="18.5" r="3" />
      <path d="M18.5 17v3M17 18.5h3" />
    </svg>
  );
}
