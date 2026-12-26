// «كلمات القرآن» in «حبر» while its source has not arrived (/today/words; the approved board empty/ink/ink-m4-words.png and its
// addendum), read only in a build with VITE_THEME_INK=on and VITE_POLISH_EMPTY=on, and only when the reader's style is «حبر». What it
// says and what it does are the ornate page's (polish/empty/WordsEmpty.tsx), from the same places: one phrase of our Quran text letter
// for letter (words-sample.ts), each word a button between two hairlines, the chosen one in a gold ring; and at the page's foot, on
// the raised paper, that word large, «تظهر المعاني بعد وصول بيانات مجمع الملك فهد» and the source. No meaning of ours. The board's
// panel lies over a dimmed page; here nothing is dimmed, for it is part of the page and closes nothing.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useI18n } from '../../i18n'
import { getAyah } from '../../quran/api'
import { num } from '../../v2/daily/format'
import { useTools } from '../../v2/daily/ToolParts'
import { afterFonts, inkBox } from '../../v2/ink-centre'
import { EMPTY_TEXT } from '../../v2/polish/empty/strings-empty'
import { phraseFrom, WORDS_SAMPLE } from '../../v2/polish/empty/words-sample'
import { useSuras } from '../../v2/reading/useSuraNames'
import { InkPage } from '../kit'
import './words-ink.css'

/** «ينتظر بيانات المجمع» at the head's end, as on the board, where it has the room for its words on one line; in a longer language, at
 *  320 points or in a large text, a line of its own under the head. */
function useRoom(text: string) {
  const [fits, setFits] = useState(true)
  const probe = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const el = probe.current
    const head = el?.closest('.ik-page')?.querySelector('.ik-head')
    const title = head?.querySelector('.ik-title')
    if (!el || !head || !title) return
    const look = () => {
      const [h, t] = [head.getBoundingClientRect(), title.firstChild ? range(title) : title.getBoundingClientRect()]
      setFits(el.getBoundingClientRect().width <= (h.width - t.width) / 2 - 20 - 12)
    }
    look()
    void document.fonts?.ready.then(look)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null
    ro?.observe(head)
    return () => ro?.disconnect()
  }, [text])
  return { fits, probe }
}
/** The words of the ayah stand on their one baseline, so it is the chosen one's ring that is set round its ink, by as much as the
 *  middle of its letters and their marks is from the middle of its button (words-ink.css .wdi-w::before). */
function useRings(words: string[] | null) {
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = row.current
    if (!el || !words?.length) return
    const look = () => {
      for (const b of el.querySelectorAll<HTMLElement>('.wdi-w')) {
        const ink = inkBox(b)
        const at = b.getBoundingClientRect()
        if (!ink) continue
        b.style.setProperty('--x', `${((ink.left + ink.right - at.left - at.right) / 2).toFixed(2)}px`)
        b.style.setProperty('--y', `${((ink.top + ink.bottom - at.top - at.bottom) / 2).toFixed(2)}px`)
      }
    }
    afterFonts(look)
    document.fonts?.addEventListener?.('loadingdone', look)
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(look) : null
    ro?.observe(el)
    return () => {
      document.fonts?.removeEventListener?.('loadingdone', look)
      ro?.disconnect()
    }
  }, [words])
  return row
}
const range = (el: Element) => {
  const r = document.createRange()
  r.selectNodeContents(el)
  return r.getBoundingClientRect()
}

export default function WordsInk() {
  const { lang } = useI18n()
  const { s } = useTools()
  const E = EMPTY_TEXT[lang]
  const suras = useSuras()
  const [words, setWords] = useState<string[] | null>(null)
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    getAyah(WORDS_SAMPLE.sura, WORDS_SAMPLE.aya).then(
      (r) => alive && setWords(r?.text ? phraseFrom(r.text, WORDS_SAMPLE.from) : []),
      () => alive && setWords([]),
    )
    return () => {
      alive = false
    }
  }, [])
  const name = suras?.find((x) => x.n === WORDS_SAMPLE.sura)?.name
  // the last word of the phrase until another is pressed, as on the ornate page
  const on = words?.length ? (sel ?? words.length - 1) : -1
  const { fits, probe } = useRoom(E.waiting)
  const row = useRings(words)
  // the raised paper goes on under the app's floating bar (kit.css [data-ik-raised])
  useLayoutEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-ik-raised', '')
    return () => root.removeAttribute('data-ik-raised')
  }, [])
  const waiting = (
    <span className="wdi-wait" data-testid="words-waiting">
      {E.waiting}
    </span>
  )
  return (
    <InkPage title={s.wordsTitle} testId="words-ink" className="wdi" end={fits ? waiting : undefined}>
      <span ref={probe} className="wdi-wait wdi-probe" aria-hidden="true">
        {E.waiting}
      </span>
      {!fits && <p className="wdi-under">{waiting}</p>}
      {name && (
        <p className="wdi-ref" lang="ar" dir="rtl">
          {name} {num(WORDS_SAMPLE.aya, 'ar')}
        </p>
      )}
      <section aria-label={s.wordsTitle}>
        <div ref={row} className="wdi-words" lang="ar" dir="rtl" data-testid="words-sample">
          {(words ?? []).map((w, i) => (
            <button key={i} type="button" className="wdi-w ik-tap" aria-pressed={on === i} onClick={() => setSel(i)}>
              {w}
            </button>
          ))}
        </div>
        <p className="wdi-tap">{E.tapWord}</p>
      </section>
      <section className="wdi-panel" aria-live="polite" data-testid="words-panel">
        {words && on >= 0 && (
          <p className="wdi-wd" lang="ar" dir="rtl">
            {words[on]}
          </p>
        )}
        <div className="ink-orn wdi-orn" aria-hidden="true">
          <i />
        </div>
        <p className="wdi-later" data-testid="words-later">
          {E.meaningsLater}
        </p>
        <p className="wdi-src">
          <span>{s.wordsTitle}</span>
          <span aria-hidden="true"> · </span>
          <span>{E.complex}</span>
        </p>
      </section>
    </InkPage>
  )
}
