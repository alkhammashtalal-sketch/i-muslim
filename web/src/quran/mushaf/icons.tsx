// The reader's bar icons, drawn like the app's others (v2/reading/icons.tsx: 24-unit grid, 1.6 stroke, currentColor).
const base = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, focusable: false }
type P = { size?: number }

export const IcDrop = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M12 3.5c3 4 5.5 7.2 5.5 10.2A5.5 5.5 0 0 1 6.5 13.7C6.5 10.7 9 7.5 12 3.5z" />
    <path d="M10 15.5a2 2 0 0 0 2 2" />
  </svg>
)
export const IcMushaf = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M12 6.5c-2-1.6-4.6-2-7.5-2v13c2.9 0 5.5.4 7.5 2 2-1.6 4.6-2 7.5-2v-13c-2.9 0-5.5.4-7.5 2z" />
    <path d="M12 6.5v13" />
  </svg>
)
export const IcHide = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M4 8.5h16M4 12h9M4 15.5h16" />
    <rect x="14.5" y="10.2" width="5.5" height="3.6" rx="1.2" fill="currentColor" stroke="none" />
  </svg>
)
export const IcPaper = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <circle cx="12" cy="12" r="7.5" />
    <path d="M12 4.5a7.5 7.5 0 0 0 0 15z" fill="currentColor" />
  </svg>
)
export const IcAyat = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M5 6.5h14M5 12h14M5 17.5h9" />
  </svg>
)
export const IcPrev = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="m9 6 6 6-6 6" />
  </svg>
)
export const IcNext = ({ size = 20 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="m15 6-6 6 6 6" />
  </svg>
)
/** «القراءات» (add-on 0072-add160 §ب2): two open books, one behind the other. */
export const IcQiraat = ({ size = 22 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M12 8c-1.8-1.3-4.1-1.6-6.5-1.6V18c2.4 0 4.7.3 6.5 1.6 1.8-1.3 4.1-1.6 6.5-1.6V6.4c-2.4 0-4.7.3-6.5 1.6z" />
    <path d="M12 8v11.6M8 4.4h8" />
  </svg>
)
