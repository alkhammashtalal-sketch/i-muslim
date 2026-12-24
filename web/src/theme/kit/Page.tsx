// A page of «حبر» (design-system-ink.md §4 «الشريط العلوي»; the approved boards, all-pages-1224/screens): the head, and
// under it the page's scroller.
//   - The head: a thin back arrow, the title in Plex 500 at 16 in the middle, an optional control at the end; 52 tall under
//     the phone's status area, no ground and no line of its own (the time's light shows through it whole).
//   - The status area and the island (header-safe-area.md, as PaintedHeader): nothing stands in them, at rest or in
//     scrolling. The head is out of the scroller, so the page's words end at its foot, melting there while the page is
//     scrolled (kit.css [data-scrolled]), and none passes under the clock or the title. No bar is drawn.
//   - The scroller is a daily screen's own (.dt-screen), so the bar, the back gesture and the lessons' «to the top» stay as
//     they are; the page ends above the floating bar where one shows.
//   - Every framed word and icon is centred by its ink with the app's own measure (ink-nudge.ts), read once the page is
//     drawn (frames.ts, and the screen's own `frames`).
import { useEffect, useRef, type ReactNode } from 'react'
import { IconChevronBack } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { feel } from '../../v2/daily/adhkar/focus/haptics'
import { goBack } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import type { InkAxes } from '../../v2/ink-centre'
import { KIT_FRAMES } from './frames'
import { useInkVariant } from './use-variant'
import './kit.css'

/** What answers a press with the phone's light tap (the reader's own switch for vibration, as the adhkar's). */
const TAP = '.ik-ib, .ik-btn, .ik-chip, .ik-seg button, .ik-row.is-link, .ik-tap'

type Props = {
  title: string
  titleLang?: string
  testId: string
  /** At the head's other end: an icon button (`.ik-ib`) or a short text button. */
  end?: ReactNode
  /** Where «back» goes; none: where the reader came from inside the app, else the home (Screen.tsx goBack). */
  onBack?: () => void
  className?: string
  /** More frames centred by their ink: the screen's own constant, the same object at every render. */
  frames?: Record<string, InkAxes>
  children: ReactNode
}

export function InkPage({ title, titleLang, testId, end, onBack = goBack, className, frames, children }: Props) {
  const { lang } = useI18n()
  const variant = useInkVariant()
  const page = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = page.current
    if (!el) return
    let alive = true
    let stop: (() => void) | undefined
    void import('../../v2/ink-nudge').then((m) => {
      if (alive) stop = m.watchNudge(el, frames ? { ...KIT_FRAMES, ...frames } : KIT_FRAMES)
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [frames])
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const look = () => {
      const on = el.scrollTop > 1
      if (on !== el.hasAttribute('data-scrolled')) el.toggleAttribute('data-scrolled', on)
    }
    look()
    el.addEventListener('scroll', look, { passive: true })
    return () => el.removeEventListener('scroll', look)
  }, [])
  return (
    <div ref={page} className={`ik-page${className ? ` ${className}` : ''}`} data-light={variant} data-testid={testId} onClick={(e) => e.target instanceof Element && e.target.closest(TAP) && feel('tap')}>
      <header className="ik-head" data-testid="ik-head">
        <button type="button" className="ik-ib ik-back" onClick={onBack} aria-label={TODAY[lang].back} data-testid="ik-back">
          <IconChevronBack size={22} />
        </button>
        <h1 className="ik-title" lang={titleLang} dir={titleLang === 'ar' ? 'rtl' : undefined}>
          {title}
        </h1>
        <div className="ik-end">{end}</div>
      </header>
      <div ref={scroller} className="dt-screen ik-scroll">
        <main id="main" className="ik-main">
          {children}
        </main>
      </div>
    </div>
  )
}
