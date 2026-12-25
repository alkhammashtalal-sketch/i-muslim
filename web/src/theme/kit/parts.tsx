// «حبر»'s controls and lines (design-system-ink.md §4, ds-kit.png; the approved boards of 24 Dec): the section's title with
// its small star, the row between hairlines, the segments, the chip, the filled button and the second one, the switch and
// the search box. Drawn with the root's own names (tokens-ink.css), so the day and the night follow; every one is 44
// points to a finger, 8 apart or more, reads both ways, grows with the phone's text and stays drawn in forced colours
// (kit.css). None holds a word of its own: the words are the screen's.
import { createContext, useContext, useId, useLayoutEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type InputHTMLAttributes, type KeyboardEvent, type MouseEvent, type ReactNode, type Ref } from 'react'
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
  /** The title's id, for the name of the control in `end` (<InkSwitch labelledBy>). */
  titleId?: string
  /** The line (or lines) under the title. */
  sub?: ReactNode
  /** At the row's end: a time, a chosen value. */
  value?: ReactNode
  /** Before the words: a disc, a star. */
  lead?: ReactNode
  /** The arrow after the value (a row that opens something has it by itself, unless a control stands in `end`). */
  chevron?: boolean
  onClick?: (e: MouseEvent) => void
  /** Where the row goes: the whole of it is then a link, and `onClick` its move inside the app. A press that asks for
   *  another tab (a key held, the middle button) stays the browser's, as on the app's other links (BookLink.tsx). */
  href?: string
  /** A control of its own at the row's end (a switch, a button): beside what the row opens, never inside its press. */
  end?: ReactNode
  /** On what is pressed, or on the row where nothing is. */
  testId?: string
}
/** A row between hairlines, 58 tall at least; with `onClick` the whole of it is the button (with `href`, the link), up to
 *  the control in `end`. */
export function InkRow({ title, titleId, sub, value, lead, chevron, onClick, href, end, testId }: RowProps) {
  const opens = !!(onClick || href)
  const body = (
    <>
      {lead}
      <span className="ik-row-text">
        <span className="ik-row-t" id={titleId}>
          {title}
        </span>
        {sub}
      </span>
      {value !== undefined && <span className="ik-row-v">{value}</span>}
      {(chevron ?? (opens && !end)) && <InkChevron />}
    </>
  )
  const go = (e: MouseEvent) => {
    if (!onClick || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
    e.preventDefault()
    onClick(e)
  }
  const press = (className: string) =>
    href ? (
      <a className={className} href={href} onClick={go} data-testid={testId}>
        {body}
      </a>
    ) : (
      <button type="button" className={className} onClick={onClick} data-testid={testId}>
        {body}
      </button>
    )
  if (!end)
    return opens ? (
      press('ik-row is-link')
    ) : (
      <div className="ik-row" data-testid={testId}>
        {body}
      </div>
    )
  return (
    <div className="ik-row has-end" data-testid={opens ? undefined : testId}>
      {opens ? press('ik-row-go') : <span className="ik-row-go">{body}</span>}
      {end}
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

/** What a list holds, chosen by words alone over a hairline, a gold line under the one shown (the approved board of the answer,
 *  all-pages-1224/screens/answer.png): where a split switch or a field stands over it, so that the page has no third pill in a
 *  row. The arrow keys move between them, as in the app's own tabs (v2/reading/ui.tsx). */
export function InkTabList<T extends string>({ label, choices, value, onChange, testId }: { label: string; choices: readonly { id: T; text: ReactNode; testId?: string }[]; value: T; onChange: (v: T) => void; testId?: string }) {
  const move = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const rtl = document.documentElement.dir === 'rtl'
    const step = e.key === 'ArrowLeft' ? (rtl ? 1 : -1) : e.key === 'ArrowRight' ? (rtl ? -1 : 1) : 0
    if (!step) return
    const to = (i + step + choices.length) % choices.length
    onChange(choices[to].id)
    ;(e.currentTarget.parentElement?.children[to] as HTMLElement | undefined)?.focus()
  }
  return (
    <div role="tablist" aria-label={label} className="ik-tabs" data-testid={testId}>
      {choices.map((c, i) => (
        <button key={c.id} type="button" role="tab" aria-selected={c.id === value} tabIndex={c.id === value ? 0 : -1} onClick={() => onChange(c.id)} onKeyDown={(e) => move(e, i)} data-testid={c.testId}>
          {c.text}
        </button>
      ))}
    </div>
  )
}

type Btn = ButtonHTMLAttributes<HTMLButtonElement> & { testId?: string; ref?: Ref<HTMLButtonElement> }
/** The chips' group, whose chosen chip has the id its name ends with (null: a chip alone, or a group of many choices). */
const ChipsOf = createContext<string | null>(null)
/** A chip: a hairline round the words, the chosen one's line in the ink. One that chooses nothing (an action, another page)
 *  takes `aria-pressed={undefined}`. */
export function InkChip({ on = false, className, testId, children, ...p }: Btn & { on?: boolean }) {
  const group = useContext(ChipsOf)
  return (
    <button type="button" aria-pressed={on} id={on && group ? `${group}-on` : undefined} {...p} className={cls('ik-chip', className)} data-testid={testId}>
      {children}
    </button>
  )
}
/** The row of chips: one line, moved by the finger, or `wrap` on more than one. A screen reader hears the group by its label
 *  and the chosen chip's own words («الأقسام، أذكار الصباح»); `many`, where more than one may be chosen, by its label alone.
 *  On one line the chosen chip is brought whole into view as the page opens and as the choice changes (a long language, a
 *  large text): the line alone moves, never the page. */
export function InkChips({ label, wrap = false, many = false, children }: { label: string; wrap?: boolean; many?: boolean; children: ReactNode }) {
  const id = useId()
  const line = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = line.current
    if (!el || wrap) return
    const bring = (behavior: ScrollBehavior) => {
      const on = el.querySelector('[aria-pressed="true"]')
      if (!on || el.scrollWidth <= el.clientWidth + 1) return
      const [a, b, cs] = [el.getBoundingClientRect(), on.getBoundingClientRect(), getComputedStyle(el)]
      // how far it is out past the page's own side, at the line's left and at its right
      const left = b.left - (a.left + parseFloat(cs.paddingLeft))
      const right = b.right - (a.right - parseFloat(cs.paddingRight))
      // wider than the line itself: its first word
      const by = left < 0 && right > 0 ? (cs.direction === 'rtl' ? right : left) : left < 0 ? left : right > 0 ? right : 0
      if (Math.abs(by) > 0.5) el.scrollTo({ left: el.scrollLeft + by, behavior })
    }
    bring('auto')
    let live = true
    // the letters' own widths, once the fonts are in
    void document.fonts?.ready.then(() => live && bring('auto'))
    const mo = new MutationObserver(() => bring(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'))
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ['aria-pressed'] })
    return () => {
      live = false
      mo.disconnect()
    }
  }, [wrap])
  return (
    <ChipsOf.Provider value={many ? null : id}>
      <div ref={line} role="group" id={id} aria-label={label} aria-labelledby={many ? undefined : `${id} ${id}-on`} className={cls('ik-chips', wrap && 'is-wrap')}>
        {children}
      </div>
    </ChipsOf.Provider>
  )
}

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

/** The search box round a field that a page draws and keeps by itself (the Quran's search, «هو الله»): the kit's pill and its glass. */
export const InkSearchBox = ({ role, children }: { role?: 'search'; children: ReactNode }) => (
  <div className="ik-search" role={role}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true" focusable="false">
      <circle cx="11" cy="11" r="6" />
      <path d="M20 20l-4.5-4.5" />
    </svg>
    {children}
  </div>
)
