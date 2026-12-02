// A page turned by the finger (Talal's decision of 26 November 23:03: «تقليب صفحات الأسماء والآية والمصحف يتبع الإصبع
// مثل بطاقات add253»): the Names pages, the ayah sheet and the mushaf reader's pages. The turn was a swipe judged on
// release (add-on 0072-add54, paging/swipe.js); now, by the fan's gesture system (paging/drag.ts):
//   - the page goes with the finger 1:1 across while it drags (written to its transform in the frame, no React render);
//     a little give where there is no page that way;
//   - let go, the finger's speed carries it on (drag.ts releaseTo, the fan's own rule): past half a page, or flicked, the
//     page goes on out the way the finger went, the turn is made, and the new page comes in from the other side and
//     settles in TURN_MOTION.user ms; otherwise it settles back;
//   - a move first down is the page's own scroll (lockAcross); a tap is a tap, and the click after a drag is no tap;
//   - «تقليل الحركة»: the page still goes with the finger (the finger's own move is no animation), and the turn is a plain
//     switch, at once, as before.
// The buttons and the keys turn at once, as they did.
import { useDrag } from '@use-gesture/react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { lockAcross, releaseTo, TURN_EASE, TURN_MOTION } from './drag'
import { coveredBySheet, notMine } from './covered'

type Step = 1 | -1

export type PageTurn = {
  /** The page shown, once drawn (null while it loads): a new value after a turn brings the new page in. */
  page: string | number | null
  /** There is a page that way (+1 the next, -1 the previous). */
  can: (k: Step) => boolean
  /** Turn to it (the same as its button). */
  turn: (k: Step) => void
  /** The finger's way that brings the next page: +1 to the right (Arabic and Urdu, and the mushaf in every language, as
   *  a printed mushaf turns), -1 to the left. */
  nextSide: () => Step
  on?: boolean
  /** The element that moves; the gesture's own element otherwise. */
  moving?: RefObject<HTMLElement | null>
  /** A mouse drags it too (the mushaf's pages, as their swipe did); otherwise a finger or a pen only, so a mouse still
   *  selects the text. */
  mouse?: boolean
}

const stillNow = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
/** The give past the last page: at most this many pixels. */
const GIVE = 56
/** A turn waits this long at most for the new page to be drawn, then comes back in anyway. */
const WAIT_MS = 2500
/** The finger moved more than a tap's slop: the click that follows is no tap. */
const SLOP = 8

/** Where the page is drawn across now (px), mid-settle too. */
const offsetOf = (el: HTMLElement) => {
  const t = getComputedStyle(el).transform
  return t && t !== 'none' ? new DOMMatrix(t).m41 : 0
}
const put = (el: HTMLElement, x: number, ms = 0, ease = TURN_EASE) => {
  el.style.transition = ms ? `transform ${Math.round(ms)}ms ${ease}` : 'none'
  el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`
}
const rest = (el: HTMLElement) => {
  el.style.transition = ''
  el.style.transform = ''
  el.style.willChange = ''
}

/** Turns the pages of `ref`'s element by the finger. `turning` is true from the turn until the new page is drawn (a
 *  page that loads keeps the old one meanwhile, out of sight). */
export function usePageTurn<T extends HTMLElement>(ref: RefObject<T | null>, opts: PageTurn): { turning: boolean } {
  const latest = useRef(opts)
  latest.current = opts
  const on = opts.on ?? true
  const [turning, setTurning] = useState(false)
  // idle, drag (the finger on it), out (going out after a turn), wait (the turn made, the new page not drawn yet),
  // in (the new page coming in), back (settling back)
  const st = useRef<{ phase: 'idle' | 'drag' | 'out' | 'wait' | 'in' | 'back'; base: number; x: number; w: number; k: Step; from: string | number | null; moved: boolean; t: number }>({
    phase: 'idle', base: 0, x: 0, w: 0, k: 1, from: null, moved: false, t: 0,
  })
  const frame = useRef(0)
  const moving = () => latest.current.moving?.current ?? ref.current

  const later = (ms: number, f: () => void) => {
    window.clearTimeout(st.current.t)
    st.current.t = window.setTimeout(f, ms)
  }
  const settleBack = (el: HTMLElement) => {
    const s = st.current
    if (stillNow() || Math.abs(s.x) < 0.5) {
      rest(el)
      s.phase = 'idle'
      return
    }
    s.phase = 'back'
    put(el, 0, TURN_MOTION.user)
    later(TURN_MOTION.user + 20, () => {
      if (st.current.phase !== 'back') return
      st.current.phase = 'idle'
      const m = moving()
      if (m) rest(m)
    })
  }
  const comeIn = () => {
    const s = st.current
    const el = moving()
    setTurning(false)
    if (!el) {
      s.phase = 'idle'
      return
    }
    // from the other side, where the next page lay
    const x0 = -s.k * latest.current.nextSide() * s.w
    put(el, x0)
    void el.getBoundingClientRect()
    s.phase = 'in'
    s.x = 0
    put(el, 0, TURN_MOTION.user)
    later(TURN_MOTION.user + 20, () => {
      if (st.current.phase !== 'in') return
      st.current.phase = 'idle'
      const m = moving()
      if (m) rest(m)
    })
  }
  const commit = (el: HTMLElement, k: Step, q: number) => {
    const s = st.current
    const o = latest.current
    s.k = k
    s.from = o.page
    if (stillNow()) {
      // a plain switch, at once
      rest(el)
      s.phase = 'idle'
      o.turn(k)
      return
    }
    // on out the way the finger went, in what is left of the turn's time
    s.phase = 'out'
    const ms = Math.max(90, TURN_MOTION.user * (1 - Math.min(1, Math.abs(q))))
    put(el, k * o.nextSide() * s.w, ms, 'cubic-bezier(.3,.7,.4,1)')
    later(ms, () => {
      if (st.current.phase !== 'out') return
      st.current.phase = 'wait'
      setTurning(true)
      latest.current.turn(k)
      later(WAIT_MS, () => st.current.phase === 'wait' && comeIn())
    })
  }

  // The new page drawn: in it comes.
  useLayoutEffect(() => {
    const s = st.current
    if (s.phase === 'wait' && opts.page != null && opts.page !== s.from) comeIn()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opts.page])

  useDrag(
    ({ first, last, xy: [x], initial: [x0], velocity: [vx], direction: [dx], tap, canceled, event }) => {
      const s = st.current
      const el = moving()
      if (!el) return
      if (first) {
        if (s.phase === 'out' || s.phase === 'wait') return
        // a sheet or a dialog over the page, or a move from inside one (Talal 18:55, add-on 0072-add273 §4): never a turn
        const page = ref.current
        if (!page || notMine(page, (event as Event).target)) return
        if (!latest.current.mouse && (event as PointerEvent).pointerType === 'mouse') return
        window.clearTimeout(s.t)
        // caught mid-settle: from where it is drawn
        s.base = s.phase === 'in' || s.phase === 'back' ? offsetOf(el) : 0
        s.x = s.base
        // a page's width: the view that clips it, out to the gutter, so the page goes wholly out of sight
        s.w = el.parentElement?.clientWidth || el.offsetWidth || window.innerWidth
        s.moved = false
        s.phase = 'drag'
        el.style.willChange = 'transform'
        put(el, s.base)
      }
      if (s.phase !== 'drag') return
      // a sheet opened while the finger was on the page: the page goes back, and turns nothing
      if (coveredBySheet(ref.current)) {
        settleBack(el)
        return
      }
      if (tap) {
        settleBack(el)
        return
      }
      const side = latest.current.nextSide()
      // the finger's own distance (use-gesture's `movement` starts after the tap's slop: the page would lag behind it)
      let off = s.base + (x - x0)
      if (Math.abs(x - x0) > SLOP) s.moved = true
      const k: Step = off * side > 0 ? 1 : -1
      if (off !== 0 && !latest.current.can(k)) off = Math.sign(off) * Math.min(GIVE, Math.abs(off) * TURN_MOTION.rubber)
      s.x = off
      if (!last) {
        cancelAnimationFrame(frame.current)
        frame.current = requestAnimationFrame(() => {
          if (st.current.phase === 'drag') put(el, st.current.x)
        })
        return
      }
      cancelAnimationFrame(frame.current)
      // let go: pages toward the next, carried on by the finger's speed (pages a millisecond), then the nearest page
      const q = (off * side) / s.w
      const v = canceled ? 0 : (side * vx * dx) / s.w
      const to = Math.max(-1, Math.min(1, releaseTo(q, 0, v, Math.abs(vx))))
      if (to !== 0 && latest.current.can(to as Step) && !coveredBySheet(ref.current)) commit(el, to as Step, q)
      else settleBack(el)
    },
    { target: ref, enabled: on, axis: 'x', filterTaps: true, pointer: { keys: false } },
  )

  // A move first across is the turn's alone; the click a drag ends with is no tap (a word, a link, the paper's bars).
  const bound = useRef<HTMLElement | null>(null)
  const offs = useRef<(() => void) | null>(null)
  useEffect(() => {
    const el = on ? ref.current : null
    if (el === bound.current) return
    offs.current?.()
    offs.current = null
    bound.current = el
    if (!el) return
    const unlock = lockAcross(el, { mine: (e) => !notMine(el, e.target) })
    const click = (e: MouseEvent) => {
      if (!st.current.moved) return
      st.current.moved = false
      e.preventDefault()
      e.stopPropagation()
    }
    const down = () => {
      if (st.current.phase === 'idle') st.current.moved = false
    }
    el.addEventListener('click', click, true)
    el.addEventListener('pointerdown', down, true)
    offs.current = () => {
      unlock()
      el.removeEventListener('click', click, true)
      el.removeEventListener('pointerdown', down, true)
    }
  })
  useEffect(
    () => () => {
      offs.current?.()
      cancelAnimationFrame(frame.current)
      window.clearTimeout(st.current.t)
    },
    [],
  )
  return { turning }
}
