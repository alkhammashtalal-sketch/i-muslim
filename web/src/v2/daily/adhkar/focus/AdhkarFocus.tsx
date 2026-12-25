// «أذكار الصباح» / «المساء» / «الليل» as a reading mode (relay/w1/topics/adhkar-focus.md G3; Talal 12 Dec 18:57: «لازم
// يكون اللي بينطقه في نفس الوقت هو اللي جاهز قدامك»; the decision it rests on, 0049 د and 0049-add2: «المهم ان الواحد
// بسرعة يقدر يقول الشيء ويعرف اسناده… ويكون مطمئن فيه»). One dhikr on the screen:
//   - our line «تقول في الصباح ثلاث مرات:» and the words to say in the «جدول» frame, large: the list's own SayBox, so
//     every letter is the list's (adhkar-model.ts boxText over the reviewed segments, or the Mushaf's ayat), with how to
//     say it and its meaning outside Arabic, and the narration whose wording it takes;
//   - under it one line, the grade and the takhrij (the source line that never folds, 0049-add2), and «فضله وشرحه»,
//     which opens a sheet with the rest of the list's card: «فضله» with its source line and the encyclopedia's
//     explanation, and «الحديث كاملًا» (FoldBody, as in the list): nothing the list shows is left out;
//   - the counter in the middle at the bottom, the previous and the next on its sides: where the hadith states the
//     number (data/adhkar-counts.json) each press counts, with a light tap, and the last one gives the success
//     vibration and brings the next after 0.6 s; where it states none the circle reads «تمّ», no number invented. The
//     counts are the list's own (countKey, loadCounts, saveCounts), so the two agree and both start again each day;
//   - a swipe across moves between the adhkar, the progress over the screen in one part per dhikr and «٤ من ٨»;
//   - «القائمة» opens the page whole as it is; the list opens where it was left today; at its end a quiet closing.
// Motion (G4): the shared tokens (v2/motion), the move between adhkar by document.startViewTransition where it exists
// (Safari 18+) and the same slide in CSS before it, every button pressed visibly, the sheet following the finger, and
// with «تقليل الحركة» a fade or nothing. Time light (CLAUDE.md §8): the paper of the time by day, the sky and its stars
// by night, as «هو الله» (names/TimeLayers.tsx).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type MouseEvent as RMouseEvent, type PointerEvent as RPointerEvent, type ReactNode, type RefObject } from 'react'
import { flushSync } from 'react-dom'
import { useI18n } from '../../../../i18n'
import { langDir } from '../../../../../../shared/langs'
import { IconChevronBack } from '../../../../components/Icons'
import { OVER, useClockOver } from '../../../../native/status-bar'
import { navigate } from '../../../../quran/route'
import { Failed, Loading, TrSourceLine, useTools } from '../../ToolParts'
import { trSource, withMethod2 } from '../../tr-source'
import type { useMethod2 } from '../../../method2/m2-load'
import type { SayFiles } from '../../mawaqif/say-model'
import { fill } from '../../strings-tools'
import { useDaySky } from '../../day-clock'
import { lightOf } from '../../../home/wcard/wcard-model'
import { TimeLayer } from '../../names/time-layers-lazy'
import { MakeCardsButton } from '../../../cards/MakeCardsButton'
import { ShareFailed, useShareCards } from '../../../cards/ShareAsCard'
import { shareable } from '../../../cards/shareable'
import { listDeck } from '../../mawaqif/share-dhikr'
import { watchInk } from '../../../ink-centre'
import { wholeWords } from '../../../longest-word'
import { countKey, loadCounts, saveCounts, type AdhkarItem, type AdhkarPart } from '../adhkar-model'
import { FoldBody, SayBox } from '../Adhkar'
import { VirtueBlock, type NotesFile } from '../Virtue'
import { MOTION, reduced } from '../../../motion/tokens'
import { ADVANCE_MS, loadPlace, press, savePlace, segments, startAt, swipeOf, type PartPlace } from './focus-model'
import { feel } from './haptics'
import { FocusSheet } from './FocusSheet'
import { FOCUS_TEXT } from './strings-focus'
import '../../../motion/motion.css'
import './focus.css'

export type FocusProps = {
  part: AdhkarPart
  items: AdhkarItem[] | undefined
  error: boolean
  onRetry: () => void
  /** A dhikr a link names (?hadith=, the widget's ?i=): the list opens on it. */
  opened: string | null
  say: SayFiles | null
  notes: NotesFile | null
  m2: ReturnType<typeof useMethod2>
  onList: () => void
}

/** What this page is and does, for another drawing of it («حبر», theme/adhkar/FocusInk.tsx): its state and its moves, every
 *  one the page's own, and the places its swipe and its slide work on. */
export type FocusView = {
  root: RefObject<HTMLDivElement | null>
  stageRef: RefObject<HTMLElement | null>
  cardRef: RefObject<HTMLElement | null>
  moreRef: RefObject<HTMLButtonElement | null>
  /** The swipe's handlers, for the scroller. */
  stage: HTMLAttributes<HTMLDivElement>
  h: AdhkarItem | null
  at: number | null
  n: number
  /** The count said and the number the hadith states (0: none); how full its ring is; whether the dhikr is said. */
  c: number
  total: number
  ring: number
  said: boolean
  ended: boolean
  segs: ReturnType<typeof segments>
  tr: ReturnType<typeof withMethod2>
  labelled: boolean
  enter: 'left' | 'right' | 'fade' | null
  sheet: boolean
  setSheet: (open: boolean) => void
  /** «شارك كبطاقة» of the dhikr on the screen (null: its grade is not shared), whether its set could not be made, and its
   *  sheet, to stand outside what the swipe turns. */
  share: (() => void) | null
  shareFailed: boolean
  shareSheet: ReactNode
  tap: () => void
  go: (to: number, how: 'next' | 'prev') => void
  back: () => void
}

/** The framed texts centred by their ink (CLAUDE.md §8, Talal 3 Dec 09:43): focus.css reads --ink-x/--ink-y in their padding. */
const INK = { '.fx-ib': 'both', '.fx-pill-in': 'both', '.fx-nav': 'both', '.fx-count-in': 'both', '.fx-more': 'y', '.fx .dhikr-box': 'y', '.fx-end-btn': 'both', '.fx-again': 'y', '.fx-full': 'y', '.dhikr-virtue .src a': 'y' } as const

/** Another seed than the page's (names/paper-light.ts PAGE_STAR_SEED), so the two skies do not repeat each other. */
const SEED_CTRL = 1403

type ViewTR = { finished: Promise<void>; skipTransition?: () => void }
type StartVT = (cb: () => void) => ViewTR
const vtOf = (): StartVT | null => {
  const d = document as Document & { startViewTransition?: StartVT }
  return typeof d.startViewTransition === 'function' ? d.startViewTransition.bind(document) : null
}

const back = () => (history.length > 1 ? history.back() : navigate('/'))

/** The arrows, drawn the way the reading goes (no CSS mirror, so their ink is measured where it is drawn), their ink
 * (7.5–16.5 with the stroke) in the middle of the 24 box. */
const LEFT = 'M15.5 5l-7 7 7 7'
const RIGHT = 'M8.5 5l7 7-7 7'
const Chevron = ({ d }: { d: string }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
)
const Star = ({ className }: { className?: string }) => (
  <svg className={className} width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path fill="currentColor" d="M12 1l3.1 4.9L20.8 4l-1.9 5.7L23 12l-4.1 2.3 1.9 5.7-5.7-1.9L12 23l-3.1-4.9L3.2 20l1.9-5.7L1 12l4.1-2.3L3.2 4l5.7 1.9z" />
  </svg>
)

/** «الحديث كاملًا» in the sheet: the list's own button and fold (0049-add2), folded at each opening. */
function FullHadith({ h, fold }: { h: AdhkarItem; fold: boolean }) {
  const { s } = useTools()
  const [open, setOpen] = useState(fold)
  const id = `fx-fold-${h.id}`
  return (
    <>
      <div className="fx-rule" aria-hidden="true">
        <i />
        <Star />
        <i />
      </div>
      <button type="button" className="dhikr-more fx-full" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)} data-testid={`more-${h.id}`}>
        <span>{s.fullHadith}</span>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true" focusable="false">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div id={id} className="dhikr-fold" hidden={!open} data-testid={`fold-${h.id}`}>
        {/* (3008's morning line is on the screen itself, under the source, as on the list's card: not again in here) */}
        {open && <FoldBody h={h} />}
      </div>
    </>
  )
}

/** The sheet's words: the rest of the list's card, in its order: «فضله» (VirtueBlock), then «الحديث كاملًا» (`fold`:
 *  opened, for the identity test). */
export function SheetBody({ h, part, notes, fold = false }: { h: AdhkarItem; part: AdhkarPart; notes: NotesFile | null; fold?: boolean }) {
  return (
    <>
      <VirtueBlock h={h} part={part} notes={notes} />
      <FullHadith key={h.id} h={h} fold={fold} />
    </>
  )
}

export default function AdhkarFocus({ part, items, error, onRetry, opened, say, notes, m2, onList, draw }: FocusProps & { draw?: (v: FocusView) => ReactNode }) {
  const { lang, s, num, t } = useTools()
  const { content } = useI18n()
  const f = FOCUS_TEXT[lang] ?? FOCUS_TEXT.ar
  const rtl = langDir(lang) === 'rtl'
  // «ضوء الوقت» (CLAUDE.md §8): the widget's state now, the night where there is none
  const light = lightOf(useDaySky().state)
  // the phone's clock over the page's own light: it covers the app's header
  useClockOver(light === 'night' ? 'night' : 'paper', OVER.layer)
  const [place, setPlace] = useState<PartPlace>(() => loadPlace(part))
  const [at, setAt] = useState<number | null>(() => (items ? startAt(items, loadPlace(part), opened) : null))
  const [counts, setCounts] = useState<Record<string, number>>(loadCounts)
  const [sheet, setSheet] = useState(false)
  // «شارك كبطاقة» (all-pages-1224 §3): its sheet stands outside the stage, whose swipe turns the dhikrs
  const cards = useShareCards()
  // the CSS entrance where document.startViewTransition is missing (iOS 15–17), or the fade with less motion
  const [enter, setEnter] = useState<'left' | 'right' | 'fade' | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => (title.current ? wholeWords(title.current) : undefined), [part, lang])
  const stage = useRef<HTMLElement>(null)
  const card = useRef<HTMLElement>(null)
  const moreBtn = useRef<HTMLButtonElement>(null)
  const timer = useRef(0)
  // the move under way (a view transition), while the words slide
  const moving = useRef<ViewTR | null>(null)
  // the place for the handlers and the timer (read after the render that set it)
  const atRef = useRef(at)
  useLayoutEffect(() => {
    atRef.current = at
  }, [at])
  const n = items?.length ?? 0

  // the list's place once its dhikrs have come
  useEffect(() => {
    if (items && atRef.current === null) setAt(startAt(items, loadPlace(part), opened))
  }, [items, part, opened])
  // kept for today (G3.7): the dhikr reached, the ones said without a number, the end reached
  useEffect(() => {
    if (at === null || !items || !n) return
    savePlace(part, { at: Math.min(at, n - 1), said: place.said, ...(at >= n ? { ended: true } : {}) })
  }, [at, place.said, part, items, n])
  // the counts the list or the widget wrote while this was away
  useEffect(() => {
    const read = () => setCounts(loadCounts())
    window.addEventListener('muslim:widgets', read)
    window.addEventListener('focus', read)
    return () => {
      window.removeEventListener('muslim:widgets', read)
      window.removeEventListener('focus', read)
    }
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => (root.current ? watchInk(root.current, INK) : undefined), [])
  // the shell's header and bar, under this page and out of sight, out of reach of the keyboard and VoiceOver too
  useEffect(() => {
    const under = [...document.querySelectorAll<HTMLElement>('.topbar.v2, .v2-nav')]
    const was = under.map((e) => e.inert)
    for (const e of under) e.inert = true
    return () => under.forEach((e, i) => (e.inert = was[i]))
  }, [])

  /** To another dhikr (or the closing screen, `n`): the old one leaves and the new comes from the reading's end side
   *  for «next», from its start side for «previous» (G4.2). */
  const go = useCallback(
    (to: number, how: 'next' | 'prev') => {
      const from = atRef.current
      if (from === null || !n) return
      window.clearTimeout(timer.current)
      timer.current = 0
      const target = Math.max(0, Math.min(n, to))
      if (target === from) return
      // the side the old one leaves to: «next» in a right-to-left page moves the words to the right
      const leave = (how === 'next') === rtl ? 'right' : 'left'
      const apply = () => {
        setSheet(false)
        setAt(target)
        if (target === n) feel('end')
      }
      const vt = vtOf()
      if (reduced()) {
        setEnter('fade')
        apply()
      } else if (vt && card.current) {
        const html = document.documentElement
        // focus.css names the card on both sides of the move (view-transition-name) and slides it by this side
        html.dataset.fxMove = leave
        const tr = vt(() =>
          flushSync(() => {
            setEnter(null)
            apply()
          }),
        )
        moving.current = tr
        void tr.finished.finally(() => {
          if (moving.current === tr) moving.current = null
          if (html.dataset.fxMove === leave) delete html.dataset.fxMove
        })
      } else {
        setEnter(leave === 'right' ? 'left' : 'right')
        apply()
      }
    },
    [n, rtl],
  )

  // While the words slide (200 ms at most) the browser hit-tests its picture of the page, not the page, so a tap lands
  // on the root and is lost: a quick «التالي» twice, or the counter pressed as the next dhikr comes. Such a tap cuts the
  // slide short, and its click goes to the button under the finger, found by its box (the browser's own hit-test,
  // just after the slide is cut, can still miss this page).
  useEffect(() => {
    const html = document.documentElement
    let pt: { x: number; y: number } | null = null
    const under = (x: number, y: number) => {
      const all = root.current ? [...root.current.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]')] : []
      for (let i = all.length - 1; i >= 0; i--) {
        const b = all[i].getBoundingClientRect()
        if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return all[i]
      }
      return null
    }
    const down = (e: PointerEvent) => {
      pt = null
      if (e.target !== html || !moving.current) return
      moving.current.skipTransition?.()
      pt = { x: e.clientX, y: e.clientY }
    }
    const click = (e: MouseEvent) => {
      const p = pt
      pt = null
      if (e.target !== html || !p) return
      const el = under(p.x, p.y)
      if (!el) return
      e.stopPropagation()
      el.click()
    }
    window.addEventListener('pointerdown', down, true)
    window.addEventListener('click', click, true)
    return () => {
      window.removeEventListener('pointerdown', down, true)
      window.removeEventListener('click', click, true)
    }
  }, [])

  const h = items && at !== null && at < n ? items[at] : null
  const total = h?.count?.n ?? 0
  const key = h ? countKey(h.id, part) : ''
  const c = h ? (counts[key] ?? 0) : 0
  const said = !!h && (h.count ? c >= total : place.said.includes(h.id))

  /** The counter (G3.4): one press, one count; the last brings the next after 0.6 s. A dhikr said already: the next. */
  const tap = () => {
    if (!h || at === null || timer.current) return
    if (said) return go(at + 1, 'next')
    if (h.count) {
      // the list or the widget may have counted since
      const now = loadCounts()
      const r = press(now[key] ?? 0, total)
      const all = { ...now, [key]: r.n }
      saveCounts(all)
      setCounts(all)
      if (!r.complete) return feel('tap')
    } else setPlace((p) => ({ ...p, said: [...p.said, h.id] }))
    feel('done')
    const from = at
    timer.current = window.setTimeout(() => {
      timer.current = 0
      if (atRef.current === from) go(from + 1, 'next')
    }, ADVANCE_MS)
  }

  // ── the swipe (G3.5): the card follows the finger across (not with less motion), and a swipe moves to the next or
  //    the previous; a drag down scrolls the words as before (touch-action: pan-y).
  const drag = useRef<{ id: number; x: number; y: number; t: number; dx: number; on: boolean } | null>(null)
  const dragged = useRef(false)
  const follow = (dx: number) => {
    const el = card.current
    if (!el || reduced()) return
    // at the ends the card only leans
    const edge = (dx > 0) === rtl ? at !== null && at >= n : at === 0
    const x = edge ? dx * 0.3 : dx
    el.style.transition = 'none'
    el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`
    el.style.opacity = String(1 - Math.min(0.35, (Math.abs(x) / Math.max(1, el.offsetWidth)) * 0.7))
  }
  const settle = () => {
    const el = card.current
    if (!el) return
    el.style.transition = `transform ${MOTION.base}ms var(--ease-enter), opacity ${MOTION.base}ms var(--ease-enter)`
    el.style.transform = ''
    el.style.opacity = ''
  }
  const onDown = (e: RPointerEvent) => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return
    // a touch that panned gives no click after it: the mark is the last drag's only until the next press
    dragged.current = false
    // «حبر»'s row of chips moves under the finger on its own: no swipe of the page begins on it
    if (import.meta.env.VITE_THEME_INK === 'on' && e.target instanceof Element && e.target.closest('.ik-chips')) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), dx: 0, on: false }
  }
  const onMove = (e: RPointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (!d.on) {
      if (Math.abs(d.dx) < 10 || Math.abs(d.dx) < Math.abs(dy) * 1.2) return
      d.on = true
      // held by the stage while it moves
      try {
        ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
      } catch {
        // no capture: the drag goes on while the finger stays over the stage
      }
    }
    follow(d.dx)
  }
  const onUp = (e: RPointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d || d.id !== e.pointerId || !d.on) return
    dragged.current = true
    const dir = swipeOf(e.clientX - d.x, e.clientY - d.y, performance.now() - d.t, stage.current?.clientWidth ?? 390, rtl)
    const from = atRef.current ?? 0
    if (dir === 1 && from < n) go(from + 1, 'next')
    else if (dir === -1 && from > 0) go(from - 1, 'prev')
    else settle()
  }
  const onCancel = () => {
    if (drag.current?.on) settle()
    drag.current = null
  }
  // a swipe that ends over a button is not its press
  const onClickCapture = (e: RMouseEvent) => {
    if (!dragged.current) return
    dragged.current = false
    e.stopPropagation()
    e.preventDefault()
  }

  // the arrow keys as the arrows on the screen (the reading's end side is «next»)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (sheet || cards.open || e.defaultPrevented || (e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]')) return
      const a = atRef.current
      if (a === null) return
      const fwd = rtl ? 'ArrowLeft' : 'ArrowRight'
      const bwd = rtl ? 'ArrowRight' : 'ArrowLeft'
      if (e.key === fwd && a < n) go(a + 1, 'next')
      else if (e.key === bwd && a > 0) go(a - 1, 'prev')
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [go, n, rtl, sheet, cards.open])

  const ended = at !== null && n > 0 && at >= n
  const segs = items && at !== null ? segments(items, part, at, counts, place.said) : []
  const tr = h && lang !== 'ar' ? withMethod2(h, trSource(h, h.translation), m2, content) : null
  const labelled = !!h && !!h.box.length && !h.quran
  const share = h && shareable(h) && (h.box.length > 0 || h.quran) ? () => cards.share(() => listDeck(h, part, { lang, content, say, beside: tr, mark: t.badgeMT })) : null
  const ring = h ? (h.count ? Math.min(1, c / total) : said ? 1 : 0) : 0
  const R = 48
  const C = 2 * Math.PI * R

  // «حبر»: the same state and moves in its own drawing
  if (import.meta.env.VITE_THEME_INK === 'on' && draw) {
    const stageOn = { onPointerDown: onDown, onPointerMove: onMove, onPointerUp: onUp, onPointerCancel: onCancel, onClickCapture }
    return draw({ root, stageRef: stage, cardRef: card, moreRef: moreBtn, stage: stageOn, h, at, n, c, total, ring, said, ended, segs, tr, labelled, enter, sheet, setSheet, share, shareFailed: cards.failed, shareSheet: cards.sheet, tap, go, back })
  }

  return (
    <div ref={root} className="fx adhkar-motion" dir={rtl ? 'rtl' : 'ltr'} data-light={light} data-part={part} data-testid="adhkar-focus">
      {/* the paper of the time by day, the sky by night (CLAUDE.md §8); its stars clear of every text and control */}
      <TimeLayer part="paper" light={light} rtl={rtl} />
      <header className="fx-head">
        <button type="button" className="fx-ib" aria-label={t.back} onClick={back}>
          <IconChevronBack size={22} />
        </button>
        <h1 ref={title} className="fx-title">
          {s.cat[part]}
        </h1>
        <button type="button" className="fx-pill" onClick={onList} data-testid="focus-list">
          <span className="fx-pill-in">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true" focusable="false">
              <path d="M8 7h12M8 12h12M8 17h12M4 7h.1M4 12h.1M4 17h.1" />
            </svg>
            <span>{f.list}</span>
          </span>
        </button>
      </header>
      {n > 0 && at !== null && (
        <>
          <div className="fx-prog" aria-hidden="true" data-testid="focus-progress">
            {segs.map((x, i) => (
              <i key={i} className={x || undefined} />
            ))}
          </div>
          <p className="fx-pcap" aria-live="polite" data-testid="focus-of">
            {fill(f.ofN, { n: num(Math.min(at, n - 1) + 1), of: num(n) })}
          </p>
        </>
      )}
      <main
        id="main"
        ref={stage}
        className="fx-stage"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
        onClickCapture={onClickCapture}
      >
        {/* the words' sky: it scrolls with them, and by night its stars stay clear of the dhikr whole */}
        <div className="fx-sky">
          {light === 'night' && <TimeLayer key={`stars-${at ?? 'x'}`} part="stars" whole=".fx-card, .fx-end" />}
          {error ? (
            <Failed onRetry={onRetry} />
          ) : !items || at === null ? (
            <Loading />
          ) : n === 0 ? (
            <p className="tool-note">{s.empty}</p>
          ) : ended ? (
            <section ref={card} className="fx-end" data-enter={enter ?? undefined} data-testid="focus-end">
              <Star className="fx-end-star" />
              <h2 className="fx-end-title">{f.closing[part]}</h2>
              <p className="fx-end-note">{s.resetsDaily}</p>
              <button type="button" className="fx-end-btn" onClick={back} data-testid="focus-back">
                {f.back}
              </button>
              <button type="button" className="fx-again" onClick={() => go(0, 'prev')} data-testid="focus-again">
                {f.again}
              </button>
            </section>
          ) : (
            h && (
              <article
                ref={card}
                key={`${part}:${h.id}`}
                className="fx-card"
                data-hadith={h.id}
                data-enter={enter ?? undefined}
                data-testid="focus-card"
                {...(labelled ? { 'aria-labelledby': `adhkar-${h.id}` } : { 'aria-label': fill(s.hadithNo, { n: num(Number(h.id)) }) })}
              >
                <SayBox h={h} part={part} say={say} />
                <div className="fx-under">
                  <div className="dhikr-src">
                    {h.grade && (
                      <span className={`tool-badge${h.tier === '3' ? ' hasan' : ''}`} lang="ar" dir="rtl">
                        {h.grade}
                      </span>
                    )}
                    {h.attribution && (
                      <span className="tool-muted" lang="ar" dir="rtl">
                        {h.attribution}
                      </span>
                    )}
                  </div>
                  <button ref={moreBtn} type="button" className="fx-more" aria-haspopup="dialog" aria-expanded={sheet} onClick={() => setSheet(true)} data-testid="focus-more">
                    <span>{f.more}</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                      <path d="M6 15l6-6 6 6" />
                    </svg>
                  </button>
                </div>
                {/* under the source, on the reading screen itself and not in the sheet alone (the council of 24 Dec 2026, item 8) */}
                {h.composed && (
                  <p className="dhikr-composed" data-testid="focus-composed">
                    {s.composedLine}
                  </p>
                )}
                <TrSourceLine tr={tr} tier={h.tier} />
                {share && (
                  <div className="cd-make-row">
                    <MakeCardsButton testId="focus-cards" onClick={share} />
                    <ShareFailed show={cards.failed} />
                  </div>
                )}
              </article>
            )
          )}
        </div>
      </main>
      {h && (
        <footer className="fx-ctrl">
          {/* by night the stars round the counter too, clear of its buttons and its line */}
          {light === 'night' && <TimeLayer key={`stars-ctrl-${at ?? 'x'}`} part="stars" seed={SEED_CTRL} />}
          <div className="fx-row">
            <button type="button" className="fx-nav" aria-label={f.prev} disabled={!at} onClick={() => at && go(at - 1, 'prev')} data-testid="focus-prev">
              <Chevron d={rtl ? RIGHT : LEFT} />
            </button>
            <button
              type="button"
              className={`fx-count${said ? ' is-said' : ''}`}
              aria-label={h.count ? fill(s.countAria, { n: num(c), of: num(total) }) : f.markAria}
              aria-describedby="fx-hint"
              onClick={tap}
              data-testid="focus-count"
              data-n={c}
              data-total={total || undefined}
            >
              <svg className="fx-ring" width="104" height="104" viewBox="0 0 104 104" aria-hidden="true" focusable="false">
                <circle cx="52" cy="52" r={R} className="fx-ring-track" />
                <circle cx="52" cy="52" r={R} className="fx-ring-fill" strokeDasharray={`${(ring * C).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 52 52)" />
              </svg>
              <span className="fx-count-in">{h.count && !said ? `${num(c)}/${num(total)}` : s.done}</span>
            </button>
            <button type="button" className="fx-nav" aria-label={f.next} onClick={() => at !== null && go(at + 1, 'next')} data-testid="focus-next">
              <Chevron d={rtl ? LEFT : RIGHT} />
            </button>
          </div>
          <p className="fx-hint" id="fx-hint">
            {h.count ? s.tapEach : f.markHint}
          </p>
        </footer>
      )}
      {h && (
        <FocusSheet open={sheet} onClose={() => setSheet(false)} label={f.more} returnTo={moreBtn}>
          <SheetBody h={h} part={part} notes={notes} />
        </FocusSheet>
      )}
      {cards.sheet}
    </div>
  )
}
