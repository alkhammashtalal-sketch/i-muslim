// B10's main moment (relay/w1/topics/motion-premium.md, Talal 13 Dec 21:04): a situation's card pressed, its icon's
// circle moves and grows into the icon of the situation page's header. One view-transition name (ICON_VT) on the
// pressed circle and on the header's medallion, by document.startViewTransition where the browser has it (Safari 18,
// Chrome); before it (iOS 15–17) the header's medallion grows from the circle's size in CSS (.mq-grow). With «تقليل
// الحركة» neither: the page comes in with its fade (premium-empty.css). Every duration is a G4 token (≤ 200 ms,
// CLAUDE.md §11; the topic's 320 waits for Talal's word, as B9's).
import { openToday } from '../../daily/Screen'
import { feel } from '../../daily/adhkar/focus/haptics'
import { reduced } from '../../motion/tokens'
import { ICON_VT } from './mawaqif-premium'

type ViewTR = { finished: Promise<void> }
type StartVT = (cb: () => void | Promise<void>) => ViewTR

/** How the situation page being opened arrives: by the view transition, by the CSS fallback, or plainly. Read once. */
export type Arrival = 'vt' | 'css' | null
let arrival: Arrival = null
export function takeArrival(): Arrival {
  const a = arrival
  arrival = null
  return a
}

/** The header's medallion of the page that opens (SituationPremium.tsx), as soon as it is drawn. */
function drawn(selector: string, ms: number): Promise<void> {
  return new Promise((ok) => {
    const t0 = performance.now()
    const look = () => (document.querySelector(selector) || performance.now() - t0 > ms ? ok() : requestAnimationFrame(look))
    look()
  })
}

/** Opens a situation's page from its card, the card's circle carried into the header (or, without the browser's view
 *  transition, the header's medallion growing in CSS). */
export function openSituation(id: string, circle: Element | null) {
  feel('tap')
  const go = () => openToday(`/mawaqif/${id}`)
  const d = document as Document & { startViewTransition?: StartVT }
  if (reduced() || !(circle instanceof HTMLElement)) {
    arrival = null
    go()
    return
  }
  if (typeof d.startViewTransition !== 'function') {
    arrival = 'css'
    go()
    return
  }
  arrival = 'vt'
  const html = document.documentElement
  circle.style.setProperty('view-transition-name', ICON_VT)
  html.dataset.mqFly = ''
  const t = d.startViewTransition.call(document, () => {
    circle.style.removeProperty('view-transition-name')
    go()
    return drawn('[data-mq-head-icon]', 700)
  })
  void t.finished.finally(() => delete html.dataset.mqFly)
}

/** The «الآن» card's gold glow plays once, at the screen's first opening in this session. */
let glowed = false
/** Whether this opening glows (read in the page's first render, pure); markGlowed() after it has. */
export const shouldGlow = () => !glowed && !reduced()
export const markGlowed = () => void (glowed = true)
