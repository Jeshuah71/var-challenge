/**
 * Small inline icons. Every status that uses color also has one of these
 * shapes and a word, so meaning never depends on color alone (WCAG 1.4.1).
 */
const base = { width: 18, height: 18, viewBox: '0 0 18 18', 'aria-hidden': true, focusable: false } as const

export function CheckIcon() {
  return (
    <svg {...base}>
      <circle cx="9" cy="9" r="8" fill="currentColor" />
      <path d="M5.2 9.3l2.4 2.4 5.2-5.4" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function CrossIcon() {
  return (
    <svg {...base}>
      <circle cx="9" cy="9" r="8" fill="currentColor" />
      <path d="M6 6l6 6M12 6l-6 6" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function ClockIcon() {
  return (
    <svg {...base}>
      <circle cx="9" cy="9" r="8" fill="currentColor" />
      <path d="M9 4.8V9l2.8 1.8" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function MagnifyIcon({ out = false }: { out?: boolean }) {
  return (
    <svg {...base}>
      <circle cx="7.5" cy="7.5" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M11.4 11.4L16 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M5 7.5h5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      {!out && <path d="M7.5 5v5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />}
    </svg>
  )
}

export function ArrowRightIcon() {
  return (
    <svg {...base}>
      <path d="M3 9h11M10 4.5L14.5 9 10 13.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
