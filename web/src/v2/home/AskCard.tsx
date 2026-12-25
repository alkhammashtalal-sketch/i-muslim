import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Draft } from '../../components/Composer'
import { useI18n } from '../../i18n'
import { SUGGESTIONS } from '../../config/suggestions'
import { VoiceChat } from '../../voice/VoiceChat'
import { HOME } from './strings'
import { Rose } from '../../components/Ornaments'

/** The field's end padding in the one-row capsule (mihrab.css `.mh-ask textarea`), apart from the buttons. */
const INLINE_END = 4
const MAX = 500

/** The letters' ink that shows, above and below the baseline (CSS px): the text drawn at the screen's density and its rows
 *  read where they are at least a third covered, as a photograph of the screen reads them (CLAUDE.md §8, the measure of
 *  the e2e and the simulator's pictures). The font's own extents count the hair of a tail (ؤ, ي) that the eye does not
 *  see, and set «اكتب سؤالك» a pixel high on build 40's line. Falls back to those extents where nothing can be read. */
function shownInk(text: string, font: string, m: TextMetrics, lang: string): { asc: number; desc: number } {
  const fallback = { asc: m.actualBoundingBoxAscent, desc: m.actualBoundingBoxDescent }
  const k = Math.max(2, Math.ceil(window.devicePixelRatio || 1))
  const pad = 4
  const top = Math.ceil(m.fontBoundingBoxAscent) + pad
  const w = Math.ceil((m.actualBoundingBoxLeft + m.actualBoundingBoxRight + 2 * pad) * k)
  const h = Math.ceil((m.fontBoundingBoxAscent + m.fontBoundingBoxDescent + 2 * pad) * k)
  if (!(w > 0 && h > 0) || w * h > 4e6) return fallback
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h, lang })
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) return fallback
  // the language's own letter forms, as the field draws them (Urdu's ہ ھ ی under Amiri's locl): the canvas's language
  if ('lang' in g) (g as { lang: string }).lang = lang
  g.scale(k, k)
  g.font = font
  g.textBaseline = 'alphabetic'
  g.fillText(text, pad + m.actualBoundingBoxLeft, top)
  let a: ImageData
  try {
    a = g.getImageData(0, 0, w, h)
  } catch {
    return fallback
  }
  let r0 = -1
  let r1 = -1
  for (let y = 0; y < h; y++)
    for (let x = 3; x < a.data.length / h; x += 4)
      if (a.data[y * w * 4 + x] > 85) {
        if (r0 < 0) r0 = y
        r1 = y
        break
      }
  return r0 < 0 ? fallback : { asc: top - r0 / k, desc: (r1 + 1) / k - top }
}

/** Where the field's first and last lines put their baselines (CSS px from the top of its content), as the engine lays
 *  the text out: a hidden copy of the field with a mark of no size on the baseline at each end. The line box is not the
 *  font's alone: a letter the first font lacks (Urdu's ں and ھ outside «Amiri Arabic») comes from the next font, whose
 *  own ascent and descent move the baseline within the line (on build 40's line «اپنا سوال لکھیں» stood a pixel high). */
function baselines(el: HTMLTextAreaElement, text: string, cs: CSSStyleDeclaration, lang: string): { first: number; last: number; r0: string; r1: string } | null {
  const copy = document.createElement('div')
  const width = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
  copy.setAttribute('aria-hidden', 'true')
  copy.lang = lang
  copy.dir = cs.direction
  // fixed, so the page never grows by it: an absolute box this far left makes a right-to-left page 10,000 px wide, a
  // phone's browser then fits its frame to that width, and every row scrolled sideways inside a fixed box (the choices of
  // «صمّم صفحتك») lost its place each time the field was measured
  Object.assign(copy.style, {
    position: 'fixed',
    visibility: 'hidden',
    left: '-10000px',
    top: '0',
    width: `${width}px`,
    font: cs.font,
    lineHeight: cs.lineHeight,
    letterSpacing: cs.letterSpacing,
    wordSpacing: cs.wordSpacing,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
  })
  const mark = () => Object.assign(document.createElement('span'), { style: 'display:inline-block;width:0;height:0;vertical-align:baseline' })
  const a = mark()
  const b = mark()
  const node = document.createTextNode(text)
  copy.append(a, node, b)
  document.body.append(copy)
  const top = copy.getBoundingClientRect().top
  // the first and the last line's own words, as the engine broke them (each character's line by the middle of its box)
  const range = document.createRange()
  const lineOf = (i: number) => {
    range.setStart(node, i)
    range.setEnd(node, i + 1)
    const r = range.getBoundingClientRect()
    return r.height > 0 ? Math.round((r.top + r.bottom) / 2) : null
  }
  const firstLine = lineOf(0)
  const lastLine = lineOf(text.length - 1)
  let i0 = 0
  while (i0 < text.length - 1 && lineOf(i0 + 1) === firstLine) i0++
  let i1 = text.length - 1
  while (i1 > 0 && lineOf(i1 - 1) === lastLine) i1--
  const out = { first: a.getBoundingClientRect().top - top, last: b.getBoundingClientRect().top - top, r0: text.slice(0, i0 + 1).trim(), r1: text.slice(i1).trim() }
  copy.remove()
  return width > 0 && out.last >= out.first ? out : null
}

/** The lines a box of `width` px breaks the text into, word by word as the browser does (a word longer than the line
 *  stands alone on it): the first and the last line's letters are the text's top and bottom ink. */
function wrapped(text: string, width: number, g: CanvasRenderingContext2D): string[] {
  const rows: string[] = []
  for (const para of text.split('\n')) {
    let row = ''
    for (const w of para.split(' ')) {
      const next = row ? `${row} ${w}` : w
      if (row && g.measureText(next).width > width) {
        rows.push(row)
        row = w
      } else row = next
    }
    rows.push(row)
  }
  return rows
}

function IconArrow() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" className="icon-back">
      <path d="M19 12H5" />
      <path d="m11 6-6 6 6 6" />
    </svg>
  )
}

/** «اسأل» first (V2 §1, c01): the question box on the home page, in place of the bottom composer. The suggested
 *  questions turn in the placeholder (the dots follow them); a press on «اسأل الآن» with an empty box asks the one shown.
 *  The textarea keeps id="q" so every path that fills the question box (voice, drafts, tests) finds it. */
export function AskCard({
  onSubmit,
  busy,
  draft,
  dormant = false,
  short = false,
  onVoiceSession,
}: {
  onSubmit: (q: string) => void
  busy: boolean
  draft?: Draft | null
  /** In a conversation: only the voice session started here stays, hidden, until it closes (no box, no buttons). */
  dormant?: boolean
  /** The home's box under «السماء في المحراب» (add-on 0072-add286 §3, Talal's suggestion approved): the short placeholder
   *  «اكتب سؤالك» alone, no turning suggestion and no dots; the example questions are in the strip under the box
   *  (MihrabHome.tsx AskStrip). A press of the send button with an empty box puts the caret in it, and sends nothing. */
  short?: boolean
  onVoiceSession?: (open: boolean) => void
}) {
  const { t, lang } = useI18n()
  const s = HOME[lang]
  const list = short ? [] : SUGGESTIONS[lang]
  // A draft («ask about this ayah», the judges' page) fills the box and focuses it; it is never sent by itself. It is
  // applied here rather than by remounting, so a voice session started in this box is never cut.
  const [value, setValue] = useState(() => (draft?.text ?? '').slice(0, MAX))
  const [i, setI] = useState(0)
  const ref = useRef<HTMLTextAreaElement>(null)
  // The buttons under the question, inside the same capsule, when the longest suggestion would not stand on one line
  // beside them (add-on 0072-add271, go.md §3: «What / is / Islam?» in a field of 80 px at 320). Measured on the text's
  // own width against the room beside the buttons, so it never depends on the layout it chooses.
  const [stacked, setStacked] = useState(false)
  const draftN = useRef(draft?.n ?? 0)

  useEffect(() => {
    if (!draft) return
    if (draft.n !== draftN.current) {
      draftN.current = draft.n
      setValue(draft.text.slice(0, MAX))
    }
    ref.current?.focus()
  }, [draft])
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  useEffect(() => {
    if (value || reduced || list.length < 2) return
    const id = window.setInterval(() => setI((x) => (x + 1) % list.length), 4000)
    return () => window.clearInterval(id)
  }, [value, reduced, list.length])

  // The box is as tall as the text it shows: the question typed, or the suggestion shown as the placeholder (a placeholder
  // does not count in scrollHeight, so it is measured as the value for a moment, then emptied again: no input event, so
  // React's state is untouched; on build 16 «What are the pillars of faith?» was cut on its second line in a one-line
  // box, 0069-add4). Add-on 0072-add271 (go.md §3, the coordinator's fix): the layout follows that same text, never the
  // longest suggestion: on one line beside the buttons it stays one row, its ink in the capsule's middle (the font's own
  // ink, from the canvas, against its line box: Arabic's dots and tails sit it off the line's centre by a pixel or two);
  // only a text that wraps beside the buttons takes the capsule's width with the buttons under it, and the box grows.
  const shown = short ? s.askShort : (list[i % list.length] ?? '')
  const fit = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.paddingTop = ''
    el.style.paddingBottom = ''
    el.style.translate = ''
    const empty = !el.value
    const text = el.value || shown || t.placeholder
    if (empty) el.value = text
    const cs = getComputedStyle(el)
    const ctx = document.createElement('canvas').getContext('2d')
    if (ctx) ctx.font = cs.font
    // beside the buttons, or under them: the text's widest line against the room the row leaves it
    const form = el.form
    const actions = form?.querySelector<HTMLElement>('.ask-actions')
    if (form && actions && ctx) {
      const wide = Math.max(...text.split('\n').map((x) => ctx.measureText(x).width))
      // The home's box, whose row is a grid: its gap is not the words' room either (seven languages stood on two lines beside the
      // buttons at 360), and the buttons are measured without the points they have before them when they stand under the words, so
      // the answer is the same from both layouts. The other looks' boxes as they were: their first screens are locked.
      const row = short ? (parseFloat(getComputedStyle(form).columnGap) || 0) - (parseFloat(getComputedStyle(actions).paddingInlineStart) || 0) : 0
      const room = form.clientWidth - actions.offsetWidth - row - parseFloat(cs.paddingInlineStart) - INLINE_END
      setStacked(wide > room)
    }
    const h = el.scrollHeight
    if (empty) el.value = ''
    // a typed question scrolls past 140 px; a suggestion, shown as the placeholder, cannot scroll, so it is held whole
    // (the home's box at the phone's larger text sizes: as many lines as at the usual size, the caps grown with its letters;
    // the suggestion's in the other looks as well, whose sheet stops the field at 140: in «السماء» at the largest text the
    // second line of «اسلام کے ارکان کیا ہیں؟» was cut)
    const whole = empty && !short
    const grow = short ? Math.max(1, parseFloat(cs.fontSize) / 19) : whole ? Math.max(1, parseFloat(getComputedStyle(document.documentElement).fontSize) / 16) : 1
    const box = Math.min(h, (empty ? 260 : 140) * grow)
    el.style.height = `${box}px`
    el.style.maxHeight = whole ? 'none' : ''
    // Its ink in the box's middle, by moving the text within the same height (add-on 0072-add286 §3: on one line, and on
    // two or three as well, where build 40 left the lines low): the first line's letters make the top, the last line's
    // the bottom, each line as the box wraps it (the words laid on the content width, as the browser breaks them).
    // A look may keep room above the line for its font's marks (talal-1216: Amiri's hamza and «الله» rose past the box),
    // pulled up by as much margin (`--ask-ink-room: 1`): that room is not the box's, so the text sits where it did
    const room = cs.getPropertyValue('--ask-ink-room').trim() === '1' ? Math.max(0, -parseFloat(cs.marginTop)) : 0
    const pt = parseFloat(cs.paddingTop) - room
    const pb = parseFloat(cs.paddingBottom)
    const lh = parseFloat(cs.lineHeight)
    const n = lh ? Math.max(1, Math.round((Math.min(h, box) - pt - pb) / lh)) : 1
    const rows = ctx ? wrapped(text, el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), ctx) : []
    // the first and last lines' words: as the engine broke them for the home's box (its hidden copy), else word by word
    const tagOf = el.closest('[lang]')?.getAttribute('lang') ?? lang
    const laid = short ? baselines(el, text, cs, tagOf) : null
    const r0 = laid?.r0 || (rows[0] ?? text)
    const r1 = laid?.r1 || (rows[Math.min(n, rows.length) - 1] ?? text)
    const first = ctx?.measureText(r0)
    const last = ctx?.measureText(r1)
    if (first && last && lh && first.fontBoundingBoxAscent !== undefined && h <= box) {
      // the home's box (`short`) by the ink that shows on the baselines the engine lays; the other looks' boxes as before
      // (their first screens are locked)
      const asc = short ? shownInk(r0, cs.font, first, tagOf).asc : first.actualBoundingBoxAscent
      const desc = short ? shownInk(r1, cs.font, last, tagOf).desc : last.actualBoundingBoxDescent
      const base = (lh - (first.fontBoundingBoxAscent + first.fontBoundingBoxDescent)) / 2 + first.fontBoundingBoxAscent
      const b0 = laid?.first ?? base
      const b1 = laid ? laid.last : (n - 1) * lh + base
      // the lines' own height as laid (WebKit lays 19 px × 1.35 on whole pixels: three lines are 75, not 76.95)
      const off = (b0 - asc + b1 + desc) / 2 - (short ? Math.min(h, box) - pt - pb : n * lh) / 2
      const k = Math.max(-pt + 2, Math.min(pb - 2, off))
      // the simulator's measuring shots read what was computed (TEST builds only, cal-test.ts)
      if (import.meta.env.VITE_CAL_TEST) el.dataset.fit = JSON.stringify({ n, h, pt, pb, lh, b0, b1, asc, desc, off, rows: rows.length, r0, r1, laid })
      if (short) {
        // The home's box moves its whole field, text and placeholder alike: the field draws nothing of its own (the
        // capsule is the form's), and WebKit leaves a textarea's placeholder where it was when only its padding changes
        // (the simulator: «Écrivez votre question» stayed 2.7 px high while typed text moved).
        if (Math.abs(k) >= 0.05) el.style.translate = `0 ${-k}px`
      } else {
        // What is taken from above goes under, and no more: with nothing above to take, nothing moves and the field stays as high as its
        // lines («الخليل» at the largest text: 132 px in 130). Above it the look's room, where it keeps one.
        const up = Math.min(k, pt)
        el.style.paddingTop = `${room + pt - up}px`
        el.style.paddingBottom = `${pb + up}px`
      }
    }
  }, [t.placeholder, shown, short])
  useLayoutEffect(fit, [fit, value])
  // Again when the width changes (rotation), when the text size changes (--phone-scale and the size classes on the root,
  // src/text-size.ts) and once the fonts are in.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let width = el.clientWidth
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    ro?.observe(el)
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(fit)
    mo?.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] })
    void document.fonts?.ready.then(fit)
    return () => {
      ro?.disconnect()
      mo?.disconnect()
    }
  }, [fit])

  const submit = () => {
    // The suggestion shown stands in for an empty box only on a press of «اسأل الآن», never for a voice turn.
    const q = (value.trim() || (dormant || short ? '' : shown)).slice(0, MAX)
    if (!q && short && !dormant) ref.current?.focus()
    if (!q || busy) return
    onSubmit(q)
    setValue('')
  }

  const voice = (
    <VoiceChat
      onText={(text) => {
        setValue(text.slice(0, MAX))
        ref.current?.focus()
      }}
      onSend={submit}
      disabled={busy}
      onSession={onVoiceSession}
    />
  )
  // The same tree in both states (only what is hidden drops out, in place), so the voice component is never remounted.
  return (
    <section className="ask-card" aria-labelledby={dormant ? undefined : 'ask-card-h'} hidden={dormant}>
      <form
        className={stacked ? 'is-stacked' : undefined}
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        {!dormant && (
          <div className="ask-top">
            <h2 className="ask-label" id="ask-card-h">
              <Rose size={16} />
              {s.askLabel}
            </h2>
            <span className="ask-note">{s.askNote}</span>
          </div>
        )}
        {!dormant && (
          <label htmlFor="q" className="sr-only">
            {t.inputLabel}
          </label>
        )}
        {!dormant && (
          <textarea
            id="q"
            ref={ref}
            rows={1}
            value={value}
            maxLength={MAX}
            placeholder={shown || t.placeholder}
            // A typed question in its own direction (add-on 0072-add286 §3): an English question in the Arabic box runs
            // from the left, its question mark at its end; the empty box keeps the page's, so the placeholder starts at the
            // line's start.
            dir={value.trim() ? 'auto' : undefined}
            enterKeyHint="send"
            autoComplete="off"
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                submit()
              }
            }}
          />
        )}
        <div className="ask-foot">
          {!dormant && (
            <div className="ask-dots" dir="ltr" aria-hidden="true">
              {!value && list.slice(0, 6).map((q, k) => <span key={q} className={k === i % Math.min(list.length, 6) ? 'is-on' : ''} />)}
            </div>
          )}
          <div className="ask-actions">
            {voice}
            {/* «send» like the conversation's composer button: one question button on every screen for the tests. */}
            {!dormant && (
              <button type="submit" className="ask-now send" disabled={busy}>
                {s.askNow}
                <IconArrow />
              </button>
            )}
          </div>
        </div>
      </form>
    </section>
  )
}
