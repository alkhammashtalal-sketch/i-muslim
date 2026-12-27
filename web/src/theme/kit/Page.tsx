// A page of «حبر» (design-system-ink.md §4 «الشريط العلوي»; the approved boards, all-pages-1224/screens): the head, and
// under it the page's scroller.
//   - The head: a thin back arrow, the title in Plex 500 at 16 in the middle, an optional control at the end; 52 tall under
//     the phone's status area, no ground and no line of its own (the time's light shows through it whole).
//   - The status area and the island (header-safe-area.md, as PaintedHeader): nothing stands in them, at rest or in
//     scrolling. The head is out of the scroller, so the page's words end at its foot, melting there while the page is
//     scrolled (kit.css [data-scrolled]), and none passes under the clock or the title. No bar is drawn.
//   - The scroller is a daily screen's own (.dt-screen), so the bar, the back gesture and the lessons' «to the top» stay as
//     they are; the page ends above the floating bar where one shows.
//   - `foot`: what stays at the foot of the screen whatever the page's length (all-pages-1224.md §4 1: the steps' previous
//     and next, near the thumb): a row of its own under the scroller, clear of the home indicator, never over the words;
//     and over the app's floating bar where one shows (kit.css .ik-foot). A page that puts that bar out of sight itself
//     (`visibility: hidden`, the reading mode) has its foot at the screen's own end.
//   - Every framed word and icon is centred by its ink with the app's own measure (ink-nudge.ts), read once the page is
//     drawn (frames.ts, and the screen's own `frames`).
import { useCallback, useEffect, useLayoutEffect, useRef, type HTMLAttributes, type ReactNode, type RefObject } from 'react'
import { IconChevronBack } from '../../components/Icons'
import { useI18n } from '../../i18n'
import { OfflineLine } from '../../offline-line/OfflineLine'
import { feel } from '../../v2/daily/adhkar/focus/haptics'
import { goBack } from '../../v2/daily/Screen'
import { TODAY } from '../../v2/daily/strings-today'
import type { InkAxes } from '../../v2/ink-centre'
import { KIT_FRAMES } from './frames'
import { useInkVariant } from './use-variant'
import './kit.css'

/** What answers a press with the phone's light tap (the reader's own switch for vibration, as the adhkar's). */
const TAP = '.ik-ib, .ik-btn, .ik-chip, .ik-seg button, .ik-row.is-link, a.ik-row-go, button.ik-row-go, .ik-tap'

type Props = {
  title: string
  titleLang?: string
  testId: string
  /** At the head's other end: an icon button (`.ik-ib`) or a short text button. */
  end?: ReactNode
  /** At the head's start in the place of the way back, for a page that goes back to none («اسأل»: its language). */
  lead?: ReactNode
  /** Where «back» goes; none: where the reader came from inside the app, else the home (Screen.tsx goBack). */
  onBack?: () => void
  className?: string
  /** Whether there is a connection, where the page is told (`p.online`); none: asked of the phone (the line under the head). */
  online?: boolean
  /** More frames centred by their ink: the screen's own constant, the same object at every render. */
  frames?: Record<string, InkAxes>
  foot?: ReactNode
  /** Held at the scroller's top edge while the page is scrolled past where it stands in the page (a table's heads): the
   *  words pass under it unseen (kit.css [data-pinned]), so it needs no ground of its own. */
  pinned?: ReactNode
  /** The page's root and its scroller, for a screen with moves of its own (a swipe), and that scroller's handlers. */
  pageRef?: RefObject<HTMLDivElement | null>
  stageRef?: RefObject<HTMLElement | null>
  stage?: HTMLAttributes<HTMLDivElement>
  /** The page stands in the shell's own main (a reader's page, shell.ts): its words in a plain box, not a second main. */
  inMain?: boolean
  children: ReactNode
}

export function InkPage({ title, titleLang, testId, end, lead, onBack = goBack, className, frames, online, foot, pinned, pageRef, stageRef, stage, inMain = false, children }: Props) {
  const { lang } = useI18n()
  const variant = useInkVariant()
  const page = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const setPage = useCallback(
    (el: HTMLDivElement | null) => {
      page.current = el
      if (pageRef) pageRef.current = el
    },
    [pageRef],
  )
  const setScroller = useCallback(
    (el: HTMLDivElement | null) => {
      scroller.current = el
      if (stageRef) stageRef.current = el
    },
    [stageRef],
  )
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
  // under a foot, the fade that melts the words before the floating bar (polish/start.ts) would lie over its controls: gone
  // while the page is open (kit.css); and the foot told where the bar is out of sight
  const footed = !!foot
  useLayoutEffect(() => {
    const el = page.current
    if (!el || !footed) return
    const root = document.documentElement
    root.setAttribute('data-ik-foot', '')
    const nav = document.querySelector<HTMLElement>('.v2-nav')
    const look = () => el.toggleAttribute('data-bar-away', nav?.style.visibility === 'hidden')
    look()
    const mo = nav ? new MutationObserver(look) : null
    if (nav) mo?.observe(nav, { attributes: true, attributeFilter: ['style'] })
    return () => {
      mo?.disconnect()
      root.removeAttribute('data-ik-foot')
    }
  }, [footed])
  const off = <OfflineLine className="ik-off" testId="ik-off" online={online} />
  return (
    <div ref={setPage} className={`ik-page${className ? ` ${className}` : ''}`} data-light={variant} data-testid={testId} onClick={(e) => e.target instanceof Element && e.target.closest(TAP) && feel('tap')}>
      <header className="ik-head" data-testid="ik-head">
        {lead ?? (
          <button type="button" className="ik-ib ik-back" onClick={onBack} aria-label={TODAY[lang].back} data-testid="ik-back">
            <IconChevronBack size={22} />
          </button>
        )}
        <h1 className="ik-title" lang={titleLang} dir={titleLang === 'ar' ? 'rtl' : undefined}>
          {title}
        </h1>
        <div className="ik-end">{end}</div>
      </header>
      <div className="ik-body">
        <div {...stage} ref={setScroller} className="dt-screen ik-scroll" data-pinned={pinned ? '' : undefined} data-foot={foot ? '' : undefined}>
          {inMain ? (
            <div className="ik-main">
              {off}
              {children}
            </div>
          ) : (
            <main id="main" className="ik-main">
              {off}
              {children}
            </main>
          )}
        </div>
        {pinned && <div className="ik-pinned">{pinned}</div>}
      </div>
      {foot && <footer className="ik-foot">{foot}</footer>}
    </div>
  )
}
