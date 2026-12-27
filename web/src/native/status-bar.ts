// The phone's status bar in the two apps: whether it shows (the iPhone), and the ink of its clock, signal and battery.
//
// 1. The iPhone's bar (add-ons 0072-add3, 0072-add7 §3.5). The app launches with it hidden (Info.plist UIStatusBarHidden,
//    so the launch screen's painting is not moved when the welcome page hides it, as it was on the iPhone SE), and App.tsx
//    shows it again on every page but the welcome page, which hides it itself (Welcome.tsx).
//
// 2. The clock's ink (25 December 2026: on «يومك» in the default look, lapis from its top, the clock was black by day and at
//    night alike). One owner: whatever stands at the screen's top says what it is there, the night's colours or the paper's,
//    and for how long; the clock takes the word of the last one of the highest rank, and the phone is told only when that
//    changes. No page calls the phone's plugin for it, so none undoes another's as it closes. With nothing said, the paper.
//    Android's two bars go with it (android/bars.ts). Nothing in the browser.
//    Who speaks, and that no layer over the whole screen is left out: worker/test/clock-1225.test.ts. That it reads, on the
//    pixels: web/e2e/clock-1225.spec.ts.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { platform } from './platform'
import { CLOCK_LINE, safeTop } from './safe-top'

/** Show (or hide) the status bar in the iPhone app; nothing elsewhere. */
export function iosStatusBar(visible: boolean): void {
  if (platform() !== 'ios') return
  void import('@capacitor/status-bar')
    .then(({ StatusBar, Animation }) => (visible ? StatusBar.show() : StatusBar.hide({ animation: Animation.None })))
    .catch(() => undefined)
}

/** What is at the screen's top: dark (the night's sky, lapis: white letters) or light (the paper, the day's sky: black). */
export type Ground = 'night' | 'paper'
/** Who speaks, the later over the earlier: «حبر»'s day or night under every page, with its colours; a page; a layer over the whole screen;
 *  the welcome. */
export const OVER = { style: 0, page: 1, layer: 2, welcome: 3 } as const
export type Rank = (typeof OVER)[keyof typeof OVER]
/** The screen's foot where it is not as its top (Android's navigation bar), and the two colours themselves, for an Android
 *  web view that ends at the bars. */
export type Ends = { foot?: Ground; top?: string; bottom?: string }
type Word = Ends & { ground: Ground; rank: Rank }

const words: Word[] = []
let told = ''
let soon = false

/** The phone told what holds once the page has settled (a page that goes and the next that comes are one change). */
function tell(): void {
  if (soon) return
  soon = true
  queueMicrotask(() => {
    soon = false
    const last = words.reduce<Word>((a, b) => (b.rank >= a.rank ? b : a), { ground: 'paper', rank: OVER.style })
    const { ground, foot = ground } = last
    // A page that gives no colour of its own stands on the style's, where they are alike: «حبر»'s paper or its night (an Android web
    // view that ends at the bars had the other look's light blue over every page of it, 27 December 2026).
    const under = words.find((w) => w.rank === OVER.style)
    const top = last.top ?? (under?.ground === ground ? under.top : undefined)
    const bottom = last.bottom ?? (under?.ground === foot ? under.bottom : undefined)
    const now = [ground, foot, top, bottom].join()
    if (now === told) return
    told = now
    void import('@capacitor/status-bar')
      .then(({ StatusBar, Style }) => StatusBar.setStyle({ style: ground === 'night' ? Style.Dark : Style.Light }))
      .catch(() => undefined)
    if (platform() === 'android') void import('./android/bars').then((b) => b.androidBars({ ground, foot, top, bottom }))
  })
}

/** Says what is at the screen's top until `drop`; `to` as it changes (the page moved, the hour turned). */
export function clockOver(ground: Ground, rank: Rank = OVER.page, ends: Ends = {}): { to: (ground: Ground, ends?: Ends) => void; drop: () => void } {
  if (platform() === 'web') return { to: () => undefined, drop: () => undefined }
  const word: Word = { ...ends, ground, rank }
  words.push(word)
  tell()
  return {
    to: (g, e) => {
      if (g === word.ground && !e) return
      Object.assign(word, e, { ground: g })
      tell()
    },
    drop: () => {
      const i = words.indexOf(word)
      if (i < 0) return
      words.splice(i, 1)
      tell()
    },
  }
}

/** The same for a component, while it is drawn; null says nothing. What it says may change under a layer that came after it
 *  (the hour's light turning under a card opened from the adhkar): the word changes in its own place, never over theirs. */
export function useClockOver(ground: Ground | null, rank: Rank = OVER.page, foot?: Ground, top?: string): void {
  const word = useRef<ReturnType<typeof clockOver> | null>(null)
  const says = ground !== null
  useEffect(() => {
    if (!says) return
    const w = (word.current = clockOver(ground!, rank, { foot, top }))
    return () => {
      word.current = null
      w.drop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [says, rank])
  useEffect(() => {
    if (ground) word.current?.to(ground, { foot, top })
  }, [ground, foot, top])
}

/** The same as an element that draws nothing, where a hook would speak for both of a page's two drawings (v2/in-style.tsx). */
export function ClockOver({ ground, rank, foot, top }: { ground: Ground; rank?: Rank; foot?: Ground; top?: string }): null {
  useClockOver(ground, rank, foot, top)
  return null
}

/** The same in a page whose dark top goes up with it: the night's while `top` is behind the clock, then the page's own. */
export function ClockOverTop({ top, page }: { top: RefObject<HTMLElement | null>; page: Ground }): null {
  const [under, setUnder] = useState(true)
  useEffect(() => {
    if (platform() === 'web' || !top.current || typeof IntersectionObserver === 'undefined') return
    // the screen cut down to the clock's own line; a phone turned or resized cuts it again
    let io: IntersectionObserver | undefined
    const watch = () => {
      const y = Math.round(safeTop() * CLOCK_LINE)
      io?.disconnect()
      io = new IntersectionObserver((e) => setUnder(e[e.length - 1].isIntersecting), { rootMargin: `${-y}px 0px ${y + 1 - innerHeight}px 0px` })
      io.observe(top.current!)
    }
    watch()
    addEventListener('resize', watch)
    return () => {
      io?.disconnect()
      removeEventListener('resize', watch)
    }
  }, [top])
  useClockOver(under ? 'night' : page, OVER.page, page)
  return null
}
