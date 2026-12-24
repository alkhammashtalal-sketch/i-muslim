// «حبر»'s controls and lines (design-system-ink.md §4, ds-kit.png; the approved boards of 24 Dec): the section's title with
// its small star, the row between hairlines, the segments, the chip, the filled button and the second one, the switch and
// the search box. Drawn with the root's own names (tokens-ink.css), so the day and the night follow; every one is 44
// points to a finger, 8 apart or more, reads both ways, grows with the phone's text and stays drawn in forced colours
// (kit.css). None holds a word of its own: the words are the screen's.
import type { ButtonHTMLAttributes, CSSProperties, InputHTMLAttributes, ReactNode, Ref } from 'react'
import { InkMark } from './art'
import './kit.css'

const cls = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

/** The arrow to the reading's end (kit.css turns it in left-to-right pages). */
export const InkChevron = ({ size = 16 }: { size?: number }) => (
  <svg className="ik-chev" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

/** A section's title: the small star, the words in the text gold, a count after them in the muted ink. */
export const InkSection = ({ children, count, id, as: Tag = 'h2' }: { children: ReactNode; count?: ReactNode; id?: string; as?: 'h2' | 'h3' }) => (
  <Tag className="ik-h" id={id}>
    <InkMark />
    <span>{children}</span>
    {count !== undefined && <span className="ik-h-n">{count}</span>}
  </Tag>
)

/** The rows' group: a hairline over the first, one under each. */
export const InkList = ({ children, testId, label, style }: { children: ReactNode; testId?: string; label?: string; style?: CSSProperties }) => (
  <section className="ik-list" data-testid={testId} aria-label={label} style={style}>
    {children}
  </section>
)

type RowProps = {
  title: ReactNode
  /** The line (or lines) under the title. */
  sub?: ReactNode
  /** At the row's end: a time, a chosen value. */
  value?: ReactNode
  /** Before the words: a disc, a star. */
  lead?: ReactNode
  /** The arrow after the value (a row that opens something has it by itself). */
  chevron?: boolean
  onClick?: () => void
  testId?: string
}
/** A row between hairlines, 58 tall at least; with `onClick` the whole of it is the button. */
export function InkRow({ title, sub, value, lead, chevron = false, onClick, testId }: RowProps) {
  const body = (
    <>
      {lead}
      <span className="ik-row-text">
        <span className="ik-row-t">{title}</span>
        {sub}
      </span>
      {value !== undefined && <span className="ik-row-v">{value}</span>}
      {(chevron || onClick) && <InkChevron />}
    </>
  )
  return onClick ? (
    <button type="button" className="ik-row is-link" onClick={onClick} data-testid={testId}>
      {body}
    </button>
  ) : (
    <div className="ik-row" data-testid={testId}>
      {body}
    </div>
  )
}
/** A line under a row's title. */
export const InkSub = ({ children }: { children: ReactNode }) => <span className="ik-row-s">{children}</span>

/** A time as the app writes it (format.ts timeOf), its day period small beside it: `full` split at `bare`, the same time
 *  without its period (times-format.ts bareTime), every character of `full` kept in its place. */
export function InkTime({ full, bare }: { full: string; bare: string }) {
  const i = bare ? full.indexOf(bare) : -1
  if (i < 0) return <span className="ik-time">{full}</span>
  const before = full.slice(0, i)
  const after = full.slice(i + bare.length)
  return (
    <span className="ik-time">
      {before && <small>{before}</small>}
      {bare}
      {after && <small>{after}</small>}
    </span>
  )
}

/** Two choices or more in one hairline pill, the chosen one on the light surface. */
export function InkSegments<T extends string>({ label, choices, value, onChange, testId }: { label: string; choices: readonly { id: T; text: ReactNode; testId?: string }[]; value: T; onChange: (v: T) => void; testId?: string }) {
  return (
    <div role="group" aria-label={label} className="ik-seg" data-testid={testId}>
      {choices.map((c) => (
        <button key={c.id} type="button" aria-pressed={c.id === value} onClick={() => onChange(c.id)} data-testid={c.testId}>
          {c.text}
        </button>
      ))}
    </div>
  )
}

type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { testId?: string; ref?: Ref<HTMLButtonElement> }
/** A chip: a hairline round the words, the chosen one's line in the ink. */
export const InkChip = ({ on = false, className, testId, children, ...p }: Btn & { on?: boolean }) => (
  <button type="button" aria-pressed={on} {...p} className={cls('ik-chip', className)} data-testid={testId}>
    {children}
  </button>
)
/** The row of chips: one line, moved by the finger, or `wrap` on more than one. */
export const InkChips = ({ label, wrap = false, children }: { label: string; wrap?: boolean; children: ReactNode }) => (
  <div role="group" aria-label={label} className={cls('ik-chips', wrap && 'is-wrap')}>
    {children}
  </div>
)

/** The filled button (one on a screen at most), or `kind="line"`: the second, in a hairline; `gold`: its line in the
 *  ornament's gold («شارك كبطاقة» on the boards). */
export const InkButton = ({ kind = 'fill', gold = false, className, testId, children, ...p }: Btn & { kind?: 'fill' | 'line'; gold?: boolean }) => (
  <button type="button" {...p} className={cls('ik-btn', kind === 'line' && 'is-line', gold && 'is-gold', className)} data-testid={testId}>
    {children}
  </button>
)
/** An icon alone, 44 × 44, nothing drawn round it; its name for the reader. `ring`: in a hairline's circle (the months'
 *  arrows, «صفّر» on the boards). */
export const InkIconButton = ({ label, ring = false, className, testId, children, ...p }: Btn & { label: string; ring?: boolean }) => (
  <button type="button" {...p} className={cls('ik-ib', ring && 'is-ring', className)} aria-label={label} data-testid={testId}>
    {children}
  </button>
)

/** The switch: 46 × 28 in a hairline, ink when on (ink-components.css .switch, the app's one switch). Named by `label`, or
 *  by the row's title (`labelledBy`). */
export const InkSwitch = ({ on, onChange, label, labelledBy, disabled, testId }: { on: boolean; onChange: (on: boolean) => void; label?: string; labelledBy?: string; disabled?: boolean; testId?: string }) => (
  <button type="button" role="switch" className="switch" aria-checked={on} aria-label={label} aria-labelledby={labelledBy} disabled={disabled} onClick={() => onChange(!on)} data-testid={testId} />
)

/** The search box: a hairline pill with its glass, the ink's line while it is written in. */
export const InkSearch = ({ label, value, onChange, testId, ...p }: { label: string; value: string; onChange: (v: string) => void; testId?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) => (
  <div className="ik-search">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </svg>
    <input type="search" enterKeyHint="search" autoComplete="off" spellCheck={false} {...p} aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} data-testid={testId} />
  </div>
)

/** The segments when each is a page of its own («القرآن الكريم | الكتب»): links, the one shown marked for a reader. */
export const InkTabs = ({ label, tabs, testId }: { label: string; tabs: readonly { href: string; text: ReactNode; on: boolean; onGo: () => void; testId?: string }[]; testId?: string }) => (
  <nav className="ik-seg" aria-label={label} data-testid={testId}>
    {tabs.map((x) => (
      <a
        key={x.href}
        href={x.href}
        className="ik-tap"
        aria-current={x.on ? 'page' : undefined}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          x.onGo()
        }}
        data-testid={x.testId}
      >
        {x.text}
      </a>
    ))}
  </nav>
)
