/**
 * The VAR Challenge mark: a navy tile with a pitch outline crossed by the two
 * VAR lines, the defensive reference line (orange) and the attacker line
 * (sky blue). The colors match the lines drawn on the pitch during review.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      className="logo-mark"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="8" fill="var(--color-board)" />
      <rect x="5.75" y="9.75" width="20.5" height="12.5" rx="1.25" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="1.5" />
      <path d="M16 9.75v12.5" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M13 6v20" stroke="var(--color-var-reference)" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M19.5 6v20" stroke="var(--color-var-attacker)" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  )
}

/** Mark plus wordmark. The text is real text, so it scales and reads to screen readers. */
export function Logo() {
  return (
    <span className="logo">
      <LogoMark />
      <span className="logo-wordmark">
        <span className="logo-var">VAR</span>
        <span className="logo-challenge">Challenge</span>
      </span>
    </span>
  )
}
