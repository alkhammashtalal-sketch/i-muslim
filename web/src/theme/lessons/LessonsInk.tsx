// «علّمني الصلاة», «علّمني الوضوء» and «علّمني الحج والعمرة» in «حبر» (the approved boards all-pages-1224/screens/prayer.png and
// prayer-step.png; lessons/ink/addendum.md), read only in a build with VITE_THEME_INK=on and VITE_POLISH_LESSONS=on, and only
// when the reader's style is «حبر». One component for the three, as their ornate frame (polish/lessons/LessonsPremium.tsx):
// the lesson's own page draws inside it unchanged (lessons/<id>/lesson.js): its steps, their order, every text and source,
// the figure with its moves and the painted places are its own; what is here is the page round it, and where a few of its
// elements stand:
//   1 the choice of a prayer: the painted court over the question, each prayer a row with its hour in the eight-pointed star;
//   2 a step: the stage in the double gold line, the step's name, what to do, and under it «استمع» and the cards' buttons;
//     each sacred text alone in the manuscript's frame, what explains it outside; the prayer's map and its bar at the end;
//   3 the previous and the next held at the foot, near the thumb, the step's number between them over a row of dashes: the
//     lesson's own two buttons, pressed from here, so a step turns as it always has.
// What moves inside the lesson moves again at each of its drawings (it draws a new page for every step), before anything is
// painted: a MutationObserver's turn comes first. Elements are moved, never copied and never written to.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { FIVE, type Five } from '../../daily/prayed'
import { LessonLookContext, type LessonInkScene, type LessonLook, type LessonPainted } from '../../v2/polish/lessons/look'
import { InkButton, InkChevron, InkFrame, InkMark, InkPage, InkPrayer, InkStar } from '../kit'
import { LI_FRAMES } from './frames'
import frameCss from './frame-shadow.css?inline'
import frameUrl from './frame-shadow.css?url'
import './lessons-ink.css'

type Side = { text: string; off: boolean; press: () => void }
type Steps = { count: string; step: number; total: number; prev: Side; next: Side }
type Row = { lead: Element; end: Element; p: Five | null }
type Drawn = { choose: boolean; steps: Steps | null; frames: { el: HTMLElement; small: boolean }[]; rows: Row[]; marks: Element[] }
const NONE: Drawn = { choose: false, steps: null, frames: [], rows: [], marks: [] }

/** The two numbers of «الخطوة ٢ من ١٤», in any language's digits and in any order: the step is never the larger. */
export function stepOf(count: string): { step: number; total: number } {
  const n = (count.match(/\p{Nd}+/gu) ?? []).map((s) => Number(Array.from(s, digit).join('')))
  return n.length === 2 ? { step: Math.min(...n), total: Math.max(...n) } : { step: 0, total: 0 }
}
/** A decimal digit's value: its place after its script's zero. */
function digit(c: string): number {
  const at = c.codePointAt(0)!
  let k = 0
  while (k < 9 && /\p{Nd}/u.test(String.fromCodePoint(at - k - 1))) k++
  return k
}

/** What an ayah has round its Arabic: how it is said, and its meaning. */
const ROUND = '.translit, .en-text, .rl-line'
/** The sacred texts of a drawing of the lesson, each with what is said about it left outside: an ayah, a hadith, a dhikr. A
 *  scholar's own words, a hadith's explanation and al-Muyassar are not. */
const TEXTS = '.dhikr, .pm-big, .how-item > .ar[data-ref^="hadith:"][data-field="hadeeth"], .how-item > .ar[data-ref^="quran:"], .how-item > .ar[data-ref^="evidence:"], .full > .ar[data-ref^="hadith:"][data-field="hadeeth"], .how-item > .lsn-mushaf'
const SHORT = 90
/** The letters of a text: of an ayah the app is yet to draw as its page of the mushaf, those the lesson keeps beside it. */
const letters = (el: Element) => (el.matches('.lsn-mushaf') ? el.nextElementSibling : el)?.textContent?.trim().length ?? 0

/** Puts `els` (one after another in the page) in an element of their own, where they stood. */
function hold(els: Element[], className: string, tag = 'span'): HTMLElement {
  const box = document.createElement(tag)
  box.className = className
  els[0].before(box)
  box.append(...els)
  return box
}

/** One drawing of the lesson put in its places; what this page draws for it. */
function arrange(lesson: Element): Drawn {
  const frames = [...lesson.querySelectorAll<HTMLElement>(TEXTS)]
    .filter((el) => !el.classList.contains('lsn-pending') && letters(el) > 0)
    .map((el) => ({ small: letters(el) < SHORT, el: hold([el], 'li-frame') }))
  for (const list of lesson.querySelectorAll('.ayat')) {
    const ayat = [...list.querySelectorAll('.ayah')]
    if (!ayat.length) continue
    // alone, the ayat stand together in one frame; with their meaning beside them, each ayah in its own and its meaning under
    if (ayat.some((a) => a.querySelector(ROUND)))
      for (const a of ayat) frames.push({ el: hold([...a.children].filter((x) => !x.matches(ROUND)), 'li-frame'), small: true })
    else frames.push({ el: hold([list], 'li-frame', 'div'), small: (list.textContent?.length ?? 0) < SHORT })
  }
  // an evidence that opens with its text has nothing to stand beside the book's circle
  for (const item of lesson.querySelectorAll('.how-item')) if (item.firstElementChild?.matches('.li-frame')) item.classList.add('li-bare')
  const card = lesson.querySelector(':scope > article.card')
  if (card) {
    const what = card.querySelector(':scope > .do-text')
    const cards = card.querySelector(':scope > .lsn-cards')
    const said = what?.nextElementSibling?.matches('.lsn-listen') ? what.nextElementSibling : null
    if (what && cards) {
      const acts = document.createElement('div')
      acts.className = 'li-acts'
      what.after(acts)
      acts.append(...(said ? [said, cards] : [cards]))
    }
    card.after(...['.pm-map', '.pm-bar'].flatMap((s) => lesson.querySelector(`:scope > ${s}`) ?? []))
  }
  const rows = [...lesson.querySelectorAll<HTMLElement>('.pm-card')].map((row) => {
    const [lead, end] = ['li-lead', 'li-end'].map((c) => Object.assign(document.createElement('span'), { className: c }))
    // its words and its time side by side, or the time under them where a line cannot hold both (a large text)
    const time = row.querySelector('.pm-time')
    const words = hold([...row.querySelectorAll('.pm-name, .pm-meta')], 'li-words')
    hold(time ? [words, time] : [words], 'li-mid')
    row.prepend(lead)
    row.append(end)
    return { lead, end, p: FIVE.find((x) => x === row.dataset.prayer) ?? null }
  })
  // the small star before each section's name, the lesson's end among them
  const marks = [...(lesson.parentElement ?? lesson).querySelectorAll('h2')].map((name) => {
    const mark = Object.assign(document.createElement('span'), { className: 'li-mark' })
    name.prepend(mark)
    return mark
  })
  return { choose: lesson.matches('.pm-choose'), steps: stepsOf(lesson), frames, rows, marks }
}

/** The lesson's own step bar, read: its two buttons (pressed from the foot) and where the step is. */
function stepsOf(lesson: Element): Steps | null {
  const bar = lesson.querySelector(':scope > nav.stepper')
  const [prev, next] = bar?.querySelectorAll<HTMLButtonElement>(':scope > button') ?? []
  if (!bar || !next) return null
  const side = (b: HTMLButtonElement): Side => ({ text: b.textContent ?? '', off: b.disabled, press: () => b.click() })
  const count = bar.querySelector('.count')?.textContent ?? ''
  return { count, ...stepOf(count), prev: side(prev), next: side(next) }
}

/** The frame's sheet, one for every frame: adopted, for the app's content policy (style-src 'self', public/_headers) refuses a
 *  <style> a script writes; read by its address where a browser cannot adopt it (before iOS 16.4). */
let sheet: CSSStyleSheet | null | undefined
function dressed(root: ShadowRoot): ShadowRoot {
  if (sheet === undefined) {
    try {
      sheet = 'adoptedStyleSheets' in root ? new CSSStyleSheet() : null
      sheet?.replaceSync(frameCss)
    } catch {
      sheet = null
    }
  }
  if (sheet) root.adoptedStyleSheets = [sheet]
  else root.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: frameUrl }))
  return root
}
/** The kit's frame round a text of the lesson: in a shadow root, for the lesson's sheet gives every element under its root
 *  back to the browser; the text itself stays in the lesson's page, seen through the slot. */
function Framed({ el, small }: { el: HTMLElement; small: boolean }) {
  const root = useMemo(() => el.shadowRoot ?? dressed(el.attachShadow({ mode: 'open' })), [el])
  return createPortal(
    <InkFrame small={small}>
      <slot />
    </InkFrame>,
    root,
  )
}

/** The mark of a prayer with no hour of its own among the five: a small star, as the ornate rows have. */
const OtherMark = () => (
  <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M12 4l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L4.8 9.3l5-.7z" />
  </svg>
)

/** The foot: the previous, where the step is, the next. In one row while the words fit in it; else the number above them. */
function Foot({ s }: { s: Steps }) {
  const nav = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = nav.current
    if (!el) return
    const fit = () => {
      el.removeAttribute('data-stack')
      const room = el.clientWidth
      const need = [...el.children].reduce((n, x) => n + Math.max(x.scrollWidth, x.getBoundingClientRect().width), 0) + 20
      el.toggleAttribute('data-stack', need > room + 1)
    }
    fit()
    // again as the screen's width or the letters change: in the next frame, never inside the observer's own turn
    let frame = 0
    const later = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(fit)
    }
    const seen = typeof ResizeObserver === 'function' ? new ResizeObserver(later) : null
    if (el.parentElement) seen?.observe(el.parentElement)
    void document.fonts?.ready.then(later)
    return () => {
      cancelAnimationFrame(frame)
      seen?.disconnect()
    }
  }, [s.count, s.prev.text, s.next.text])
  return (
    <nav ref={nav} className="li-foot" aria-label={s.count} data-testid="li-foot">
      <InkButton kind="line" className="li-prev" onClick={s.prev.press} disabled={s.prev.off} testId="li-prev">
        <span className="li-back">
          <InkChevron size={17} />
        </span>
        {s.prev.text}
      </InkButton>
      <div className="li-prog">
        <span className="li-count">{s.count}</span>
        {s.total > 1 && (
          <span className="li-dash" aria-hidden="true">
            {Array.from({ length: s.total }, (_, i) => (
              <i key={i} className={i + 1 === s.step ? 'is-on' : i + 1 < s.step ? 'is-done' : undefined} />
            ))}
          </span>
        )}
      </div>
      <InkButton className="li-next" onClick={s.next.press} disabled={s.next.off} testId="li-next">
        {s.next.text}
        <InkChevron size={17} />
      </InkButton>
    </nav>
  )
}

export default function LessonsInk({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const [d, setDrawn] = useState<Drawn>(NONE)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    let last: Element | null = null
    const look = () => {
      const lesson = el.querySelector('.lsn .lesson')
      if (lesson === last) return
      last = lesson
      const now = lesson ? arrange(lesson) : NONE
      seen.takeRecords()
      flushSync(() => setDrawn(now))
    }
    const seen = new MutationObserver(look)
    seen.observe(el, { childList: true, subtree: true })
    return () => seen.disconnect()
  }, [])
  // the painted figure (add-on 00:40ب), in a build with VITE_LESSONS_PAINTED=on only, as the ornate frame loads it
  const [painted, setPainted] = useState<LessonPainted | null>(null)
  useEffect(() => {
    if (import.meta.env.VITE_LESSONS_PAINTED !== 'on') return
    let live = true
    void import('three/addons/effects/OutlineEffect.js').then((m) => {
      if (live) setPainted({ Outline: m.OutlineEffect })
    })
    return () => {
      live = false
    }
  }, [])
  // the man of the board in the painted courts (../../lessons/ink-scene.js, ink-figure.js): brought beside this page, for it
  // comes with three.js and the page's own frame need not wait for it; without it the lesson keeps the figure it had
  const [man, setMan] = useState<{ scene: LessonInkScene | null } | null>(null)
  useEffect(() => {
    let live = true
    import('../../lessons/ink-scene.js').then(
      (m) => live && setMan({ scene: m.inkScene }),
      () => live && setMan({ scene: null }),
    )
    return () => {
      live = false
    }
  }, [])
  // the stage is lit as by day in both of the style's lights: by night the page dims the whole picture a little (lessons-ink.css)
  const look = useMemo<LessonLook>(() => ({ light: 'dhuhr', painted, ink: man?.scene }), [painted, man])
  const waiting = !man || (import.meta.env.VITE_LESSONS_PAINTED === 'on' && !painted)
  return (
    <InkPage title={title} testId="lessons-ink" className={`li li-${id}`} frames={LI_FRAMES} foot={d.steps ? <Foot s={d.steps} /> : undefined}>
      {d.choose && <div className="li-court" aria-hidden="true" />}
      <div ref={box} className="li-lesson">
        <LessonLookContext.Provider value={look}>{waiting ? null : children}</LessonLookContext.Provider>
      </div>
      {d.frames.map((f, i) => (
        <Framed key={i} {...f} />
      ))}
      {d.rows.flatMap((r, i) => [
        createPortal(
          <InkStar size={52}>{r.p ? <InkPrayer p={r.p} size={20} /> : <OtherMark />}</InkStar>,
          r.lead,
          `lead-${i}`,
        ),
        createPortal(<InkChevron />, r.end, `end-${i}`),
      ])}
      {d.marks.map((el, i) => createPortal(<InkMark />, el, `mark-${i}`))}
    </InkPage>
  )
}
