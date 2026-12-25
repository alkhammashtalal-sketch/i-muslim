// The shared parts of the premium «خطتي» and «أهدافي» (relay/w1/topics/goals-premium.md B15): the prayers' small
// drawings (no figures: the sun's place over the horizon, and the crescent), the Mushaf page drawn in lines (its fifteen
// lines as the 1439 print lays the page out, the day's in gold; shapes only, never a word of the Quran), the progress
// ring, and the picker in a bottom sheet in place of the native list (the app's own Sheet: a modal dialog, so the focus
// stays inside it, Esc and a press outside close it, and it is named by its title; the choices a radio group).
import { useId, type ReactNode } from 'react'
import { Sheet } from '../../../components/Sheet'
import type { Five } from '../../../daily/prayed'
import { feel } from '../../daily/adhkar/focus/haptics'
import { PAGE_ROWS, type Row } from './goals-premium-model'
import { useI18n } from '../../../i18n'
import { countsApart } from '../../../i18n/digits'

const Svg = ({ children, size = 18 }: { children: ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {children}
  </svg>
)

/** A prayer's drawing: the sun rising, high, leaning, setting, and the crescent with a star; each drawn about the
 *  middle of its box (12, 12), so its ink sits in the middle of the station (CLAUDE.md §8). */
export function PrayerIcon({ p, size }: { p: Five; size?: number }) {
  switch (p) {
    case 'fajr':
      return (
        <Svg size={size}>
          <path d="M3 17.5h18M7.5 17.5a4.5 4.5 0 0 1 9 0M12 9V6.5M7.2 11.7 5.6 10.1M16.8 11.7l1.6-1.6" />
        </Svg>
      )
    case 'dhuhr':
      return (
        <Svg size={size}>
          <circle cx="12" cy="12" r="3.6" />
          <path d="M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6 18 18M6 18l1.4-1.4M16.6 7.4 18 6" />
        </Svg>
      )
    case 'asr':
      return (
        <Svg size={size}>
          <path d="M3 17.75h18M8 14.25a4 4 0 0 1 8 0M12 6.25v2M6.6 9.15l1.3 1.3M17.4 9.15l-1.3 1.3M4.5 14.25h1.5M18 14.25h1.5" />
        </Svg>
      )
    case 'maghrib':
      return (
        <Svg size={size}>
          <path d="M3 14.5h18M7 14.5a5 5 0 0 1 10 0M6 18h12M12 6v2" />
        </Svg>
      )
    default:
      return (
        <Svg size={size}>
          {/* the crescent's ink leans right of its box: drawn 1.2 to the left so its ink sits in the middle (CLAUDE.md §8) */}
          <g transform="translate(-1.2 0)">
            <path d="M15.5 4.5a7.5 7.5 0 1 0 4 12.6A6.2 6.2 0 0 1 15.5 4.5Z" />
            <path d="m18.5 6.2.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5Z" />
          </g>
        </Svg>
      )
  }
}

/** A Mushaf page in lines: a surah's header as a framed band, the basmala a short line in the middle, an empty line
 *  nothing, a line of text a line; the rows in `gold` drawn in gold. Decoration only: what it shows is said in words
 *  beside it. */
export function PageDrawing({ rows, gold, className, testId }: { rows: Row[] | boolean[]; gold?: number[]; className?: string; testId?: string }) {
  const W = 60
  const top = 7
  const step = (86 - top) / PAGE_ROWS
  const lit = new Set(gold ?? [])
  return (
    <svg className={`gp-page${className ? ` ${className}` : ''}`} viewBox="0 0 74 96" aria-hidden="true" focusable="false" data-testid={testId} data-gold={gold?.join(',')}>
      <rect className="gp-page-sheet" x="1" y="1" width="72" height="94" rx="3" />
      <rect className="gp-page-in" x="4.5" y="4.5" width="65" height="87" rx="1.5" />
      {rows.map((r, i) => {
        const y = top + i * step + step / 2
        const kind: Row = typeof r === 'boolean' ? 't' : r
        const on = typeof r === 'boolean' ? r : lit.has(i)
        if (kind === '-') return null
        if (kind === 'h') return <rect key={i} className="gp-page-h" x="13" y={y - 2.2} width="48" height="4.4" rx="2.2" />
        const w = kind === 'b' ? 26 : W
        return <rect key={i} className={`gp-page-l${on ? ' is-gold' : ''}`} x={(74 - w) / 2} y={y - 1.15} width={w} height="2.3" rx="1.15" />
      })}
    </svg>
  )
}

/** The ring of the plan's days: `done` of `total`, the number in its middle. */
export function Ring({ value, total, children }: { value: number; total: number; children: ReactNode }) {
  const r = 30
  const c = 2 * Math.PI * r
  const f = total > 0 ? Math.max(0, Math.min(1, value / total)) : 0
  return (
    <div className="gp-ring" data-testid="gp-ring" data-value={value} data-total={total}>
      <svg viewBox="0 0 72 72" aria-hidden="true" focusable="false">
        <circle className="gp-ring-t" cx="36" cy="36" r={r} />
        <circle className="gp-ring-f" cx="36" cy="36" r={r} strokeDasharray={`${c * f} ${c}`} transform="rotate(-90 36 36)" />
      </svg>
      <span className="gp-ring-n">{children}</span>
    </div>
  )
}

export type Choice<T> = { value: T; label: string; sub?: string; lead?: ReactNode; lang?: string }

/** A list of choices in the app's bottom sheet: one radio each, the chosen one in the lapis; choosing closes it. */
export function PickSheet<T extends string | number>({ open, onClose, title, choices, value, onPick, testId }: { open: boolean; onClose: () => void; title: string; choices: Choice<T>[]; value: T; onPick: (v: T) => void; testId: string }) {
  const id = useId()
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="gp-pick" role="radiogroup" aria-labelledby={id} data-testid={testId}>
        <span id={id} className="sr-only">
          {title}
        </span>
        {choices.map((c) => (
          <button
            key={String(c.value)}
            type="button"
            role="radio"
            aria-checked={c.value === value}
            className="gp-opt"
            data-value={c.value}
            onClick={() => {
              feel('tap')
              onPick(c.value)
              onClose()
            }}
          >
            {c.lead && <span className="gp-opt-lead">{c.lead}</span>}
            <span className="gp-opt-t">
              <span className="gp-opt-l" lang={c.lang} dir={c.lang === 'ar' ? 'rtl' : undefined}>
                {c.label}
              </span>
              {c.sub && <span className="gp-opt-s">{c.sub}</span>}
            </span>
            <span className="gp-opt-tick" aria-hidden="true">
              {c.value === value ? '✓' : ''}
            </span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

/** The eight-pointed star round a number: two squares, one turned an eighth, drawn as one outline. */
const STAR = (() => {
  const pts: string[] = []
  for (let i = 0; i < 16; i++) {
    const r = i % 2 ? 15.2 : 19.5
    const t = ((i * 22.5 - 90) * Math.PI) / 180
    pts.push(`${(20 + r * Math.cos(t)).toFixed(2)},${(20 + r * Math.sin(t)).toFixed(2)}`)
  }
  return pts.join(' ')
})()

/** The number in an eight-pointed medallion (a surah's or a juz's number, the days all five were done). */
export const Medallion = ({ children, big }: { children: ReactNode; big?: boolean }) => (
  <span className={`gp-medal${big ? ' is-big' : ''}`}>
    <svg viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <polygon className="gp-medal-o" points={STAR} />
      <circle className="gp-medal-i" cx="20" cy="20" r="12.4" />
    </svg>
    <span className="gp-medal-n">{children}</span>
  </span>
)

/** A line with its parts apart: « · » in the gold; in a line with the Arabic script's digits, where a dot reads as a zero (٠)
 *  even in gold, the comma (i18n/digits.ts countsApart; the council of 24 Dec, item 2). */
export function Dots({ text }: { text: string }) {
  const { lang } = useI18n()
  const apart = countsApart(text, lang)
  if (apart !== text) return <>{apart}</>
  const parts = text.split(' · ')
  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && (
            <span className="gp-dot" aria-hidden="true">
              {' · '}
            </span>
          )}
          {p}
        </span>
      ))}
    </>
  )
}
