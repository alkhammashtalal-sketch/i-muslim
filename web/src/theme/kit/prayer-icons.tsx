// The five prayers' small drawings as the approved boards draw them (goals.png, prayer.png; models_gli.py and models_lsi.py
// IC): the Sun rising, high, leaning and setting over its line, and the crescent with its star, a point:
// two strokes that crossed read as a cross this small (27 December 2026; worker/test/no-cross-in-icons-1224.test.ts). No figures. The
// lessons' rows, whose markup is their own renderer's, wear the same paths from their style sheet (lessons/lessons-ink.css).
import type { Five } from '../../daily/prayed'

const D: Record<Five, string> = {
  fajr: 'M5 17h14M8 17a4 4 0 0 1 8 0M12 8v2.5M7.5 11l1.4 1.2M16.5 11l-1.4 1.2M4 20h16',
  dhuhr: 'M15.6 12a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4',
  asr: 'M15.4 13a3.4 3.4 0 1 1-6.8 0a3.4 3.4 0 1 1 6.8 0M12 6v1.6M6 13H4.4M19.6 13H18M7.6 8.6l1.1 1.1M16.4 8.6l-1.1 1.1M4 19h16',
  maghrib: 'M7 16a5 5 0 0 1 10 0M4 16h16M7 19.5h10M12 6.5V9M6 9.8l1.3 1.2M18 9.8l-1.3 1.2',
  isha: 'M17.5 14.5A6.5 6.5 0 0 1 9.5 6.5a6.5 6.5 0 1 0 8 8zM18.35 6a.35.35 0 1 1-.7 0a.35.35 0 1 1 .7 0',
}

export const InkPrayer = ({ p, size = 17 }: { p: Five; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={D[p]} />
  </svg>
)
