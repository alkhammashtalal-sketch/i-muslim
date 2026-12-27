// Pieces shared by the two premium pages (B22): the few line icons the reader's set lacks, drawn on its grid (24 units,
// 1.6 stroke, currentColor), the frames centred by their ink, the boxes the night's stars keep clear of, the switch,
// and the way «تنزيل المصحف كاملًا» on the empty downloads page opens the reciters page on MushafDownload.
import type { InkAxes } from '../../ink-centre'

const base = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

export const IcTrash = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" />
  </svg>
)
export const IcWifi = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base}>
    <path d="M3.5 9.5a12 12 0 0 1 17 0M6.5 12.8a7.5 7.5 0 0 1 11 0M9.5 16a3 3 0 0 1 5 0" />
    <circle cx="12" cy="19" r="1" fill="currentColor" stroke="none" />
  </svg>
)
export const IcCheck = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...base} strokeWidth={2.2}>
    <path d="M5 12.5l4.2 4.2L19 7" />
  </svg>
)

/** The frames centred by their ink on these pages (ink-nudge.ts; CLAUDE.md §8, Talal 3 Dec 09:43), beside PremiumPage's. */
export const RCP_FRAMES: Record<string, InkAxes> = {
  '.rcp-smp': 'both',
  '.rcp-pv': 'both',
  '.rcp-ck': 'both',
  '.rcp-snum': 'both',
  '.rcp-btn': 'both',
  '.rcp-pz': 'both',
  '.rcp .rd-chip': 'both',
  '.rcp .dl-actions > button': 'both',
  '.rcp .dl-card > button': 'both',
  '.rcp .dl-range-open': 'both',
  '.rcp-danger': 'both',
}
/** What the night's stars keep clear of entire. */
export const RCP_WHOLE = '.rcp-cur, .rcp-card, .rcp-tot, .rcp-act, .rcp-wf, .rcp-emp, .rcp .rd-search, .rcp .rd-chips, .rcp-danger'

/** «تنزيل المصحف كاملًا» on the empty downloads page: the reciters page opens on MushafDownload (read once there). */
let mushafNext = false
export const askMushafFocus = () => {
  mushafNext = true
}
export const takeMushafFocus = () => {
  const v = mushafNext
  mushafNext = false
  return v
}
