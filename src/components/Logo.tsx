interface LogoProps {
  /** "light" for light backgrounds (navbar), "dark" for dark backgrounds (footer) */
  variant?: "light" | "dark";
  className?: string;
  showWordmark?: boolean;
}

/** Medora brand mark: a soft medical cross inside a rounded teal tile, with a serif wordmark. */
export function LogoMark({ variant = "light", className = "w-9 h-9" }: Omit<LogoProps, "showWordmark">) {
  const tile = variant === "dark" ? "#e8f0ef" : "#0f4c5c";
  const cross = variant === "dark" ? "#0f4c5c" : "#ffffff";
  const heart = variant === "dark" ? "#e8f0ef" : "#0f4c5c";
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <rect x="0" y="0" width="40" height="40" rx="11" fill={tile} />
      {/* rounded medical cross */}
      <path
        d="M16.5 9.5h7a1.5 1.5 0 0 1 1.5 1.5v5h5a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-5v5a1.5 1.5 0 0 1-1.5 1.5h-7a1.5 1.5 0 0 1-1.5-1.5v-5h-5A1.5 1.5 0 0 1 8.5 24.5v-7A1.5 1.5 0 0 1 10 16h5v-5a1.5 1.5 0 0 1 1.5-1.5z"
        fill={cross}
      />
      {/* small heart at the centre: care */}
      <path
        d="M20 24.2c-.2 0-.4-.1-.5-.2l-2.6-2.5a2 2 0 0 1 2.8-2.9l.3.3.3-.3a2 2 0 0 1 2.8 2.9L20.5 24a.7.7 0 0 1-.5.2z"
        fill={heart}
      />
    </svg>
  );
}

export default function Logo({ variant = "light", className = "", showWordmark = true }: LogoProps) {
  const text = variant === "dark" ? "text-white" : "text-[#14181f]";
  return (
    <span className={`inline-flex items-center gap-2 sm:gap-2.5 ${className}`} aria-label="Medora">
      <LogoMark variant={variant} className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
      {showWordmark && (
        <span className={`font-display text-[22px] sm:text-[28px] leading-none tracking-tight ${text}`}>Medora</span>
      )}
    </span>
  );
}
