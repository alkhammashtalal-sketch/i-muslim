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
  onVoiceSession,
}: {
  onSubmit: (q: string) => void
  busy: boolean
  draft?: Draft | null
  /** In a conversation: only the voice session started here stays, hidden, until it closes (no box, no buttons). */
  dormant?: boolean
  onVoiceSession?: (open: boolean) => void
}) {
  const { t, lang } = useI18n()
  const s = HOME[lang]
  const list = SUGGESTIONS[lang]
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
  const shown = list[i % list.length] ?? ''
  const fit = useCallback(() => {
    const el = ref.current
    if (!el) return
    el.style.height = 'auto'
    el.style.paddingTop = ''
    el.style.paddingBottom = ''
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
      const room = form.clientWidth - actions.offsetWidth - parseFloat(cs.paddingInlineStart) - INLINE_END
      setStacked(wide > room)
    }
    const h = el.scrollHeight
    if (empty) el.value = ''
    // a typed question scrolls past 140 px; a suggestion, shown as the placeholder, cannot scroll, so it is held whole
    const box = Math.min(h, empty ? 260 : 140)
    el.style.height = `${box}px`
    // one line: its ink at the line's middle, by moving the text within the same height
    const pt = parseFloat(cs.paddingTop)
    const pb = parseFloat(cs.paddingBottom)
    const lh = parseFloat(cs.lineHeight)
    const m = ctx?.measureText(text.split('\n')[0])
    if (m && lh && Math.round((h - pt - pb) / lh) <= 1 && m.fontBoundingBoxAscent !== undefined) {
      const base = (lh - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent
      const off = (base - m.actualBoundingBoxAscent + base + m.actualBoundingBoxDescent) / 2 - lh / 2
      const k = Math.max(-pt + 2, Math.min(pb - 2, off))
      el.style.paddingTop = `${pt - k}px`
      el.style.paddingBottom = `${pb + k}px`
    }
  }, [t.placeholder, shown])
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
    const q = (value.trim() || (dormant ? '' : shown)).slice(0, MAX)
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
