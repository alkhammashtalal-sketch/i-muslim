// The journey's line icons (the boards' own: design/defaults-140/boards.html), decoration only.
const S = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
export const Mihrab = () => (
  <svg {...S} strokeWidth={1.6}>
    <path d="M4.5 20.5h15" />
    <path d="M6 20.5V11c0-3.1 2.6-5.5 6-7.5 3.4 2 6 4.4 6 7.5v9.5" />
    <path d="M9.5 20.5v-7c0-1.7 1-3 2.5-4 1.5 1 2.5 2.3 2.5 4v7" />
  </svg>
)
export const Check = () => (
  <svg {...S} strokeWidth={2.2}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
)
export const Alarm = () => (
  <svg {...S} strokeWidth={1.7}>
    <circle cx="12" cy="13" r="7.5" />
    <path d="M12 9v4l2.5 2M4.5 4.5 7 2.5M19.5 4.5 17 2.5" />
  </svg>
)
export const Pin = () => (
  <svg {...S} strokeWidth={1.7}>
    <path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" />
    <circle cx="12" cy="10" r="2.4" />
  </svg>
)
export const Bell = () => (
  <svg {...S} strokeWidth={1.7}>
    <path d="M6.5 16.5V11a5.5 5.5 0 0 1 11 0v5.5l1.5 1.8H5l1.5-1.8Z" />
    <path d="M10 20.3a2.2 2.2 0 0 0 4 0" />
  </svg>
)
export const Moon = () => (
  <svg {...S} strokeWidth={1.7}>
    <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z" />
  </svg>
)
