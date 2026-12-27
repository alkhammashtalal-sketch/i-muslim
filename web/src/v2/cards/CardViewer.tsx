// A card of the fan on the whole screen (add-on 0072-add276, Talal 2 December 18:59 and 19:00): a tap on a card in
// «شارك العلم»'s fan opens it here, on a dark, calm ground of its own (not the app's dark look), grown from the card's
// own place in the fan. What is shown is the very file that is saved and shared: the card drawn at its full size by the
// same code and the same set as «احفظ الكل» (./draw.ts cardDrawer, the drawing makeFiles does), made a PNG, and that
// same PNG saved or shared by «احفظ هذا الكرت» and «شارك هذا الكرت».
//   - a move across: the next or the previous card, by the reading's direction (right to left in Arabic, Urdu and
//     Persian); two small arrows at the sides for whoever does not swipe; the two cards beside it drawn ahead;
//   - «٣ من ٢١» at the top, in the reader's digits, and read aloud as the card changes;
//   - a move down or «×» closes it, on the card shown: the fan has turned to it underneath;
//   - two fingers or two taps zoom; zoomed, the finger moves the card and turns nothing, until it is whole again;
//   - the mark in the card's corner keeps it in the set or leaves it out of «احفظ الكل», «شارك» and the video;
//   - its touches are its own (Talal's rule, 18:55): a <dialog> of its own in <body>, every pointer, touch, wheel and
//     key stopped at it, `touch-action: none`; nothing reaches the fan, the sheet or the name's page behind them.
// Every motion 200 ms at most, none under «تقليل الحركة» (CLAUDE.md §11). The gestures' numbers: ./viewer-gesture.ts.
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as RPointerEvent, type ReactNode, type SyntheticEvent, type WheelEvent as RWheelEvent } from 'react'
import { createPortal } from 'react-dom'
import { IconClose } from '../../components/Icons'
import { OVER, useClockOver } from '../../native/status-bar'
import { IcDownload, IcShare } from '../reading/icons'
import { axisOf, clampPan, clampZoom, closes, dragX, fitBox, slideX, swipeTo, tapZoom, VIEWER, type Axis } from './viewer-gesture'
import './card-viewer.css'

/** A card as it is saved: its PNG, that PNG as a picture for the screen, its file's name. */
export type FinalCard = { url: string; blob: Blob; name: string }

export type ViewerLabels = {
  /** «٣ من ٢١» (the reader's digits), shown at the top */
  counter: (i: number) => string
  /** «الكرت ٣ من ٢١»: the picture's name, and what is read aloud as the card changes */
  spoken: (i: number) => string
  close: string
  prev: string
  next: string
  save: string
  share: string
  inSet: string
  openInApp: string
}

type Props = {
  /** The card shown; null: closed. */
  at: number | null
  total: number
  /** The card's size in pixels (model.ts SIZES): its proportions on the screen. */
  size: { w: number; h: number }
  /** -1 right to left, 1 left to right */
  side: number
  still: boolean
  /** The fan's small pictures of the same cards: shown only for the moment the full card is drawn. */
  previews: string[] | null
  kept: (i: number) => boolean
  /** The card at its full size, as saved. */
  image: (i: number) => Promise<FinalCard>
  /** Changes whenever the cards drawn would change (the design, the size, the set, a card left out). */
  renderKey: string
  /** Where the card was in the fan when tapped, and where the fan's front card is on closing. */
  origin: DOMRect | null
  backTo: () => DOMRect | null
  labels: ViewerLabels
  /** A short line after saving (its own: the sheet's lies under this dialog). */
  status: string | null
  busy: boolean
  /** What the card holds, for a screen reader (the old card sheet's text). */
  text: ReactNode
  onAt: (i: number) => void
  onClose: () => void
  onToggle: (i: number) => void
  onSave: (c: FinalCard) => Promise<void> | void
  onShare: (c: FinalCard) => Promise<void> | void
  onOpenInApp: (() => void) | null
}

export function CardViewer(props: Props) {
  if (props.at == null || props.total < 1) return null
  return createPortal(<Viewer {...props} at={Math.max(0, Math.min(props.at, props.total - 1))} />, document.body)
}

type Gesture = {
  pts: Map<number, { x: number; y: number }>
  mode: Axis | 'idle' | 'pinch'
  x0: number
  y0: number
  t0: number
  lx: number
  ly: number
  lt: number
  vx: number
  vy: number
  dx: number
  dy: number
  panX: number
  panY: number
  pinch: { d0: number; s0: number; cx: number; cy: number } | null
  tap: { t: number; x: number; y: number } | null
  /** the finger's last places, for its speed when let go */
  trail: { t: number; x: number; y: number }[]
}

const stop = (e: SyntheticEvent) => e.stopPropagation()
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

function Viewer(props: Props & { at: number }) {
  // the phone's clock over this dark ground
  useClockOver('night', OVER.layer)
  const { at, total, side, still, size, labels } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const lift = useRef<HTMLDivElement>(null)
  const zoomEl = useRef<HTMLDivElement>(null)
  const ground = useRef<HTMLDivElement>(null)
  const bars = useRef<HTMLDivElement>(null)
  const foot = useRef<HTMLDivElement>(null)
  const fading = () => [ground.current, bars.current, foot.current].filter((x): x is HTMLDivElement => !!x)
  const latest = useRef(props)
  latest.current = props
  const ms = still ? 0 : VIEWER.ms
  const EASE = 'cubic-bezier(.2,.8,.2,1)'

  // the stage's size, and the card's whole size in it
  const [room, setRoom] = useState({ w: typeof window === 'undefined' ? 390 : window.innerWidth, h: typeof window === 'undefined' ? 600 : window.innerHeight * 0.7 })
  useLayoutEffect(() => {
    const el = stage.current
    if (!el) return
    const read = () => {
      const r = el.getBoundingClientRect()
      if (r.width && r.height) setRoom({ w: r.width, h: r.height })
    }
    read()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const fit = fitBox(size, { w: room.w - 32, h: room.h - 16 })

  // the full cards, drawn ahead: the one shown, then the next, then the one before (the others let go)
  const cache = useRef(new Map<string, FinalCard>())
  const [, setTick] = useState(0)
  const keyOf = (i: number) => `${props.renderKey}|${i}`
  const pending = useRef(new Map<string, Promise<FinalCard>>())
  /** What the screen shows of a card: as saved now, else as it was drawn a moment ago (no flash of the small picture
   *  when a card is left out and the others are numbered again). */
  const shownOf = (i: number): { c: FinalCard; now: boolean } | null => {
    const c = cache.current.get(keyOf(i))
    if (c) return { c, now: true }
    for (const [k, v] of cache.current) if (k.endsWith(`|${i}`)) return { c: v, now: false }
    return null
  }
  const finalOf = (i: number): Promise<FinalCard> => {
    const k = keyOf(i)
    const have = cache.current.get(k)
    if (have) return Promise.resolve(have)
    let p = pending.current.get(k)
    if (!p) {
      p = latest.current.image(i).then((c) => {
        cache.current.set(k, c)
        pending.current.delete(k)
        return c
      })
      p.catch(() => pending.current.delete(k))
      pending.current.set(k, p)
    }
    return p
  }
  useEffect(() => {
    let alive = true
    const want = [at, at + 1, at - 1].filter((i) => i >= 0 && i < total)
    const indexOf = (k: string) => Number(k.slice(k.lastIndexOf('|') + 1))
    for (const k of [...cache.current.keys()]) if (Math.abs(indexOf(k) - at) > 2) cache.current.delete(k)
    void (async () => {
      for (const i of want) {
        if (!alive) return
        try {
          await finalOf(i)
          // the card drawn before (another design, a card left out) shown until now: let go
          for (const k of [...cache.current.keys()]) if (indexOf(k) === i && k !== keyOf(i)) cache.current.delete(k)
        } catch {
          // not drawn: the fan's picture stays
        }
        if (alive) setTick((t) => t + 1)
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at, total, props.renderKey])

  // the zoom: written to the card in the frame, kept here; its value on the dialog for the tests
  const z = useRef({ s: 1, x: 0, y: 0 })
  const [zoomed, setZoomed] = useState(1)
  const cardBox = () => ({ w: fit.w, h: fit.h })
  const setZoom = (v: { s: number; x: number; y: number }, animate: boolean) => {
    z.current = v
    const el = zoomEl.current
    if (el) {
      el.style.transition = animate && ms ? `transform ${ms}ms ${EASE}` : 'none'
      el.style.transform = v.s === 1 && !v.x && !v.y ? '' : `translate3d(${v.x.toFixed(1)}px, ${v.y.toFixed(1)}px, 0) scale(${v.s.toFixed(3)})`
    }
    setZoomed(Math.round(v.s * 100) / 100)
  }

  // the row along: written in the frame; back to its place when the card shown changes
  const setTrack = (x: number, animate: boolean) => {
    const el = track.current
    if (!el) return
    el.style.transition = animate && ms ? `transform ${ms}ms ${EASE}` : 'none'
    el.style.transform = x ? `translate3d(${x.toFixed(1)}px, 0, 0)` : ''
  }
  const moving = useRef(0)
  useLayoutEffect(() => {
    setTrack(0, false)
    z.current = { s: 1, x: 0, y: 0 }
    dialog.current?.querySelectorAll<HTMLElement>('.cv-zoom').forEach((el) => {
      el.style.transition = 'none'
      el.style.transform = ''
    })
    setZoomed(1)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [at])
  const go = (to: number) => {
    const p = latest.current
    if (to < 0 || to >= p.total || to === p.at || moving.current) return
    if (z.current.s !== 1) setZoom({ s: 1, x: 0, y: 0 }, false)
    if (!ms) return p.onAt(to)
    setTrack(-slideX(to - p.at, room.w, side), true)
    moving.current = window.setTimeout(() => {
      moving.current = 0
      latest.current.onAt(to)
    }, ms)
  }
  useEffect(() => () => window.clearTimeout(moving.current), [])

  // opening: the dialog in the top layer, over the sheet; the card grown from its place in the fan
  const shut = useRef(false)
  useLayoutEffect(() => {
    const d = dialog.current
    if (!d) return
    if (!d.open) d.showModal?.()
    d.focus({ preventScroll: true })
    const o = props.origin
    const el = lift.current
    if (!ms || !o || !el || !o.width) return
    const r = el.getBoundingClientRect()
    if (!r.width) return
    const k = o.width / r.width
    el.style.transition = 'none'
    el.style.transform = `translate3d(${(o.left + o.width / 2 - (r.left + r.width / 2)).toFixed(1)}px, ${(o.top + o.height / 2 - (r.top + r.height / 2)).toFixed(1)}px, 0) scale(${k.toFixed(3)})`
    for (const x of fading()) (x.style.transition = 'none'), (x.style.opacity = '0')
    void el.getBoundingClientRect()
    el.style.transition = `transform ${ms}ms ${EASE}`
    el.style.transform = ''
    for (const x of fading()) (x.style.transition = `opacity ${ms}ms ease`), (x.style.opacity = '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // WebKit's own pinch of the page (gesturestart) never starts over the viewer
  useEffect(() => {
    const d = dialog.current
    if (!d) return
    const no = (e: Event) => e.preventDefault()
    d.addEventListener('gesturestart', no)
    d.addEventListener('gesturechange', no)
    return () => {
      d.removeEventListener('gesturestart', no)
      d.removeEventListener('gesturechange', no)
    }
  }, [])

  // closing: the card back to the fan's front card (the fan is on it already), then the dialog gone
  const close = () => {
    if (shut.current) return
    shut.current = true
    const el = lift.current
    const to = latest.current.backTo()
    const done = () => {
      if (dialog.current?.open) dialog.current.close()
      latest.current.onClose()
    }
    if (!ms || !el) return done()
    const r = el.getBoundingClientRect()
    el.style.transition = `transform ${ms}ms ${EASE}, opacity ${ms}ms ease`
    if (to && to.width && r.width && el.offsetWidth) {
      // from where it is now (a move down has it lower): its own box's middle is the picture's less the move
      const t = getComputedStyle(el).transform
      const now = new DOMMatrixReadOnly(t && t !== 'none' ? t : undefined)
      const bx = r.left + r.width / 2 - now.e
      const by = r.top + r.height / 2 - now.f
      el.style.transform = `translate3d(${(to.left + to.width / 2 - bx).toFixed(1)}px, ${(to.top + to.height / 2 - by).toFixed(1)}px, 0) scale(${(to.width / el.offsetWidth).toFixed(3)})`
    } else el.style.opacity = '0'
    for (const x of fading()) (x.style.transition = `opacity ${ms}ms ease`), (x.style.opacity = '0')
    window.setTimeout(done, ms)
  }

  // MARK: the finger
  const g = useRef<Gesture>({ pts: new Map(), mode: 'idle', x0: 0, y0: 0, t0: 0, lx: 0, ly: 0, lt: 0, vx: 0, vy: 0, dx: 0, dy: 0, panX: 0, panY: 0, pinch: null, tap: null, trail: [] })
  const stageMid = () => {
    const r = stage.current!.getBoundingClientRect()
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height }
  }
  const startOne = (x: number, y: number, t: number) => {
    const s = g.current
    Object.assign(s, { mode: 'idle', x0: x, y0: y, t0: t, lx: x, ly: y, lt: t, vx: 0, vy: 0, dx: 0, dy: 0, panX: z.current.x, panY: z.current.y, trail: [{ t, x, y }] })
  }
  const setLift = (dy: number, animate: boolean) => {
    const el = lift.current
    if (el) {
      el.style.transition = animate && ms ? `transform ${ms}ms ${EASE}` : 'none'
      el.style.transform = dy ? `translate3d(0, ${dy.toFixed(1)}px, 0) scale(${(1 - Math.min(dy, 400) / 2000).toFixed(3)})` : ''
    }
    const fade = dy ? String(1 - Math.min(dy / 400, 0.6)) : ''
    for (const x of fading()) {
      x.style.transition = animate && ms ? `opacity ${ms}ms ease` : 'none'
      x.style.opacity = fade
    }
  }
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button') || shut.current) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    stage.current?.setPointerCapture?.(e.pointerId)
    const s = g.current
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (s.pts.size === 2) {
      // two fingers: the zoom; a move across already begun goes back
      if (s.mode === 'swipe') setTrack(0, true)
      if (s.mode === 'down') setLift(0, true)
      const [a, b] = [...s.pts.values()]
      const m = stageMid()
      s.mode = 'pinch'
      s.pinch = { d0: Math.max(1, dist(a, b)), s0: z.current.s, cx: ((a.x + b.x) / 2 - m.x - z.current.x) / z.current.s, cy: ((a.y + b.y) / 2 - m.y - z.current.y) / z.current.s }
      s.tap = null
    } else if (s.pts.size === 1) startOne(e.clientX, e.clientY, e.timeStamp)
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (!s.pts.has(e.pointerId)) return
    s.pts.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (s.mode === 'pinch') {
      if (s.pts.size < 2 || !s.pinch) return
      const [a, b] = [...s.pts.values()]
      const m = stageMid()
      const k = clampZoom((s.pinch.s0 * dist(a, b)) / s.pinch.d0)
      const p = clampPan((a.x + b.x) / 2 - m.x - s.pinch.cx * k, (a.y + b.y) / 2 - m.y - s.pinch.cy * k, k, cardBox(), m)
      setZoom({ s: k, ...p }, false)
      return
    }
    if (s.pts.size !== 1) return
    // the speed over the last 100 ms of the move (never over less than 32 ms: events can come bunched together)
    s.trail.push({ t: e.timeStamp, x: e.clientX, y: e.clientY })
    while (s.trail.length > 2 && e.timeStamp - s.trail[1].t > 100) s.trail.shift()
    const from = s.trail[0]
    const dt = Math.max(32, e.timeStamp - from.t)
    s.vx = (e.clientX - from.x) / dt
    s.vy = (e.clientY - from.y) / dt
    s.lx = e.clientX
    s.ly = e.clientY
    s.lt = e.timeStamp
    s.dx = e.clientX - s.x0
    s.dy = e.clientY - s.y0
    if (s.mode === 'idle') {
      if (Math.hypot(s.dx, s.dy) <= VIEWER.tap) return
      s.mode = axisOf(s.dx, s.dy, z.current.s > 1.01)
      s.tap = null
    }
    const p = latest.current
    if (s.mode === 'swipe') setTrack(dragX(s.dx, p.at, p.total, side), false)
    else if (s.mode === 'down') setLift(Math.max(0, s.dy), false)
    else if (s.mode === 'pan') setZoom({ s: z.current.s, ...clampPan(s.panX + s.dx, s.panY + s.dy, z.current.s, cardBox(), stageMid()) }, false)
  }
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const s = g.current
    if (!s.pts.has(e.pointerId)) return
    s.pts.delete(e.pointerId)
    const p = latest.current
    if (s.mode === 'pinch') {
      if (s.pts.size === 1) {
        // one finger left: it moves the zoomed card from here
        const [r] = [...s.pts.values()]
        startOne(r.x, r.y, e.timeStamp)
        s.mode = z.current.s > 1.01 ? 'pan' : 'none'
      } else if (s.pts.size === 0) {
        s.pinch = null
        if (z.current.s < 1.03) setZoom({ s: 1, x: 0, y: 0 }, true)
        s.mode = 'idle'
      }
      return
    }
    if (s.pts.size) return
    const cancelled = e.type !== 'pointerup'
    if (s.mode === 'swipe') {
      const to = cancelled ? p.at : swipeTo(p.at, p.total, s.dx, s.vx, room.w, side)
      if (to === p.at) setTrack(0, true)
      else {
        if (!ms) {
          setTrack(0, false)
          p.onAt(to)
        } else {
          setTrack(-slideX(to - p.at, room.w, side), true)
          window.clearTimeout(moving.current)
          moving.current = window.setTimeout(() => {
            moving.current = 0
            latest.current.onAt(to)
          }, ms)
        }
      }
    } else if (s.mode === 'down') {
      if (!cancelled && closes(s.dy, s.vy)) close()
      else setLift(0, true)
    } else if (s.mode === 'idle' && !cancelled && e.timeStamp - s.t0 < 350) {
      // a tap; two: the zoom, on the place tapped
      const t = s.tap
      if (t && e.timeStamp - t.t < VIEWER.doubleMs && Math.hypot(e.clientX - t.x, e.clientY - t.y) < VIEWER.doublePx) {
        const m = stageMid()
        setZoom(tapZoom(z.current.s, e.clientX - m.x - z.current.x, e.clientY - m.y - z.current.y, cardBox(), m), true)
        s.tap = null
      } else s.tap = { t: e.timeStamp, x: e.clientX, y: e.clientY }
    }
    s.mode = 'idle'
  }
  const onWheel = (e: RWheelEvent<HTMLDivElement>) => {
    // a trackpad's pinch (ctrl + wheel): the zoom
    if (!e.ctrlKey) return
    const m = stageMid()
    const k = clampZoom(z.current.s * Math.exp(-e.deltaY / 100))
    setZoom({ s: k, ...clampPan(z.current.x * (k / z.current.s), z.current.y * (k / z.current.s), k, cardBox(), m) }, false)
  }
  const onKey = (e: KeyboardEvent<HTMLDialogElement>) => {
    e.stopPropagation()
    const fwd = side < 0 ? 'ArrowLeft' : 'ArrowRight'
    const back = side < 0 ? 'ArrowRight' : 'ArrowLeft'
    if (e.key === fwd) go(at + 1)
    else if (e.key === back) go(at - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(total - 1)
    else return
    e.preventDefault()
  }

  const shown = props.previews
  const cur = cache.current.get(keyOf(at))
  const kept = props.kept(at)
  const [working, setWorking] = useState(false)
  const act = async (f: (c: FinalCard) => Promise<void> | void) => {
    if (working || props.busy) return
    setWorking(true)
    try {
      await f(await finalOf(at))
    } finally {
      setWorking(false)
    }
  }
  const slides = [-1, 0, 1].map((o) => at + o).filter((i) => i >= 0 && i < total)

  return (
    <dialog
      ref={dialog}
      className="cv"
      tabIndex={-1}
      aria-label={labels.spoken(at)}
      data-testid="cards-viewer"
      data-at={at}
      data-total={total}
      data-zoom={zoomed}
      data-zoomed={zoomed !== 1 ? 'true' : undefined}
      data-kept={kept ? 'true' : 'false'}
      data-final={cur ? 'true' : 'false'}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
      onClose={stop}
      onKeyDown={onKey}
      onClick={stop}
      onPointerDown={stop}
      onPointerMove={stop}
      onPointerUp={stop}
      onPointerCancel={stop}
      onTouchStart={stop}
      onTouchMove={stop}
      onTouchEnd={stop}
      onWheel={stop}
    >
      <div ref={ground} className="cv-ground" aria-hidden="true" />
      <div ref={bars} className="cv-bars">
        <div className="cv-top">
          <button type="button" className="cv-icon" onClick={close} aria-label={labels.close} data-testid="cards-viewer-close">
            <IconClose size={20} />
          </button>
          <p className="cv-count" aria-hidden="true" data-testid="cards-viewer-count">
            {labels.counter(at)}
          </p>
          <span className="cv-icon-space" aria-hidden="true" />
        </div>
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {labels.spoken(at)}
        </p>
      </div>
      <div
        ref={stage}
        className="cv-stage"
        data-testid="cards-viewer-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onLostPointerCapture={onUp}
        onWheel={onWheel}
      >
        <div ref={track} className="cv-track">
          {slides.map((i) => {
            const o = i - at
            const c = shownOf(i)
            const src = c?.c.url ?? shown?.[i]
            const on = o === 0
            const k = props.kept(i)
            return (
              <div key={i} className="cv-slide" data-card={i} data-o={o} aria-hidden={on ? undefined : true} style={{ width: fit.w, height: fit.h, transform: `translate(-50%, -50%) translate3d(${slideX(o, room.w, side)}px, 0, 0)` }}>
                <div ref={on ? lift : undefined} className="cv-lift">
                  <div ref={on ? zoomEl : undefined} className="cv-zoom">
                    {src ? (
                      <img className="cv-img" src={src} alt={labels.spoken(i)} width={size.w} height={size.h} draggable={false} data-final={c?.now ? 'true' : 'false'} data-kept={k ? 'true' : 'false'} data-testid={on ? 'cards-viewer-img' : undefined} />
                    ) : (
                      <span className="cv-img cv-wait" role="img" aria-label={labels.spoken(i)} />
                    )}
                  </div>
                  <button
                    type="button"
                    className="cv-check"
                    role="checkbox"
                    aria-checked={k}
                    aria-label={labels.inSet}
                    tabIndex={on ? 0 : -1}
                    data-testid={on ? 'cards-viewer-check' : undefined}
                    onClick={() => props.onToggle(i)}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
        {total > 1 && (
          <>
            <button type="button" className="cv-arrow is-prev" onClick={() => go(at - 1)} disabled={at === 0} aria-label={labels.prev} data-testid="cards-viewer-prev">
              <Chev back />
            </button>
            <button type="button" className="cv-arrow is-next" onClick={() => go(at + 1)} disabled={at === total - 1} aria-label={labels.next} data-testid="cards-viewer-next">
              <Chev />
            </button>
          </>
        )}
      </div>
      <div ref={foot} className="cv-bars cv-foot">
        <div className="cv-buttons">
          <button type="button" className="cv-btn" onClick={() => void act(props.onSave)} disabled={working || props.busy} data-testid="cards-viewer-save">
            <IcDownload />
            {labels.save}
          </button>
          <button type="button" className="cv-btn is-main" onClick={() => void act(props.onShare)} disabled={working || props.busy} data-testid="cards-viewer-share">
            <IcShare />
            {labels.share}
          </button>
        </div>
        {props.onOpenInApp && (
          <button type="button" className="cv-link" onClick={props.onOpenInApp} data-testid="cards-viewer-open-in-app">
            {labels.openInApp}
          </button>
        )}
        <p className="cv-status" role="status" data-testid="cards-viewer-status">
          {props.status ?? ''}
        </p>
      </div>
      <div className="sr-only">{props.text}</div>
    </dialog>
  )
}

/** The arrow to the previous card points to the reading's start (the right in Arabic); mirrored in LTR (card-viewer.css). */
const Chev = ({ back }: { back?: boolean }) => (
  <svg className="cv-chev" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={back ? 'm9.5 6 6 6-6 6' : 'm14.5 6-6 6 6 6'} />
  </svg>
)
