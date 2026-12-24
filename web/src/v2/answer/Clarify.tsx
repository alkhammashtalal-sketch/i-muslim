// The unclear question that helps instead of closing (add-ons 0072-add262 and 0072-add265; Talal approved all three
// shapes). Under today's abstain, which stays as it is at the top of the card, in the order add265 sets:
//   1. «يسأل ليفهم ثم يجيب»: the aspects (the chosen fatwas' own subtopics) as chips, and a box to write what is meant;
//      the first question is kept, and either goes with it for one search together (`prev`, marked clarify);
//   2. «هل تقصد؟»: up to three stored questions as chips;
//   3. «نصوص قريبة»: the near ayat and hadiths letter for letter from D1, with their reference and the «مطابق للمصدر»
//      badge, under «قريبة من سؤالك وليست جوابًا مباشرًا», with no generated explanation; each opens as it always does
//      (the mushaf at the ayah, the hadith's page).
// A chip or a clarification is a new question through /api/ask with every step and check: nothing is answered from the
// suggestion itself. Every text here but the interface's lines is what the engine read from D1 (clarify-model.ts).
import { useId, useState, type FormEvent } from 'react'
import type { Quote } from '../../../../shared/api'
import { useI18n } from '../../i18n'
import { MushafFrame } from '../../components/Ornaments'
import { ReplyAyah } from './ReplyAyah'
import { MeaningBlock } from '../../quran/Meaning'
import { ReaderLink } from '../../quran/QuranIndex'
import { displayRef, fmt } from '../../quran/format'
import { quranPath } from '../../quran/route'
import { HadithBox, HadithText } from './HadithBox'
import { choiceSources, clarifyRequest, MAX_CLARIFY_CHARS, type ClarifyPrev, type ClarifyView } from './clarify-model'
import { CLARIFY } from './strings-clarify'
import './clarify.css'

export type ClarifyAsk = (q: string, prev: ClarifyPrev) => void

const RTL = new Set(['ar', 'ur', 'fa', 'ps', 'ku', 'ckb', 'sd', 'ug', 'dv', 'he', 'yi'])
const dirOf = (lang: string) => (RTL.has(lang.split('-')[0]) ? 'rtl' : 'ltr')

export function ClarifyParts({ view, onAsk, busy = false }: { view: ClarifyView; onAsk: ClarifyAsk; busy?: boolean }) {
  const { t, lang } = useI18n()
  const s = CLARIFY[lang]
  const ids = useId()
  const [draft, setDraft] = useState('')
  const send = (q: string) => {
    const r = clarifyRequest(view, q)
    if (r && !busy) onAsk(r.q, r.prev)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!clarifyRequest(view, draft) || busy) return
    send(draft)
    setDraft('')
  }
  const sources = choiceSources(view.choices).map((x) => (x === 'fatwa' ? s.fromFatwas : x === 'hadith' ? s.fromHadiths : s.fromApp))

  return (
    <div className="clr" data-testid="clarify">
      {/* 1. Ask to understand: the aspects, then the box; the first question kept. */}
      <section className="clr-part" data-part="aspects" aria-labelledby={`${ids}-u`}>
        <span className="badge clr-badge" id={`${ids}-u`}>
          {s.understand}
        </span>
        {view.aspects.length > 0 && (
          <>
            <h3 className="section-label" id={`${ids}-a`}>
              {s.aspects}
            </h3>
            <ul className="clr-chips" aria-labelledby={`${ids}-a`}>
              {view.aspects.map((a) => (
                <li key={a.id}>
                  <button type="button" className="chip clr-chip" lang={a.lang} dir={dirOf(a.lang)} aria-label={fmt(s.askThis, { q: a.text })} disabled={busy} onClick={() => send(a.text)}>
                    {a.text}
                  </button>
                </li>
              ))}
            </ul>
            <p className="small">{s.aspectsSrc}</p>
          </>
        )}
        <form className="clr-write" onSubmit={submit}>
          <label className="section-label" htmlFor={`${ids}-w`}>
            {view.aspects.length ? s.writeOr : s.write}
          </label>
          <div className="clr-write-row">
            <input
              id={`${ids}-w`}
              className="clr-input"
              type="text"
              dir="auto"
              enterKeyHint="send"
              autoComplete="off"
              maxLength={MAX_CLARIFY_CHARS}
              value={draft}
              aria-describedby={`${ids}-k`}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className="clr-send" disabled={busy || !draft.trim()}>
              {t.send}
            </button>
          </div>
          <p className="small" id={`${ids}-k`}>
            {fmt(s.keep, { q: view.prev.q })}
          </p>
        </form>
      </section>

      {/* 2. «هل تقصد؟»: the stored questions, each in its own language. */}
      {view.choices.length > 0 && (
        <section className="clr-part" data-part="choices" aria-labelledby={`${ids}-c`}>
          <h3 className="section-label" id={`${ids}-c`}>
            {s.didYouMean}
          </h3>
          <ul className="clr-chips is-column" aria-labelledby={`${ids}-c`}>
            {view.choices.map((c) => (
              <li key={c.id}>
                <button type="button" className="chip clr-chip" lang={c.lang} dir={dirOf(c.lang)} aria-label={fmt(s.askThis, { q: c.text })} disabled={busy} onClick={() => send(c.text)}>
                  {c.text}
                </button>
              </li>
            ))}
          </ul>
          {sources.length > 0 && <p className="small">{sources.join(' · ')}</p>}
        </section>
      )}

      {/* 3. The near texts, letter for letter, under their badge. */}
      {view.near.length > 0 && (
        <section className="clr-part" data-part="near" aria-labelledby={`${ids}-n`}>
          <span className="badge clr-badge" id={`${ids}-n`}>
            {s.nearBadge}
          </span>
          {view.near.map((q) => (
            <NearText key={q.id} q={q} />
          ))}
        </section>
      )}
    </div>
  )
}

/** One near text as D1 holds it: its frame, its reference, «مطابق للمصدر», the way it always opens (the mushaf at the
 *  ayah; a hadith's box with its grade, its translation in the reader's language from HadeethEnc and its page), the
 *  original source, and an ayah's meaning in the reader's language. No explanation of ours. */
function NearText({ q }: { q: Quote }) {
  const { t, lang } = useI18n()
  const pos = q.kind === 'ayah' ? /^quran:(\d{1,3}):(\d{1,3})$/.exec(q.id) : null
  return (
    <article className="section clr-near" aria-label={displayRef(q.ref, lang)}>
      <MushafFrame>
        {q.kind === 'hadith' ? (
          <HadithText text={q.text} />
        ) : import.meta.env.VITE_THEME_INK === 'on' ? (
          <ReplyAyah id={q.id} text={q.text} />
        ) : (
          <p className="sacred" lang="ar" dir="rtl">
            {q.text}
          </p>
        )}
      </MushafFrame>
      <div className="quote-meta">
        <span className="ref" lang="ar" dir="rtl">
          {displayRef(q.ref, lang)}
        </span>
        <span className="badge badge-verified">✓ {t.badgeVerified}</span>
        <div className="quote-links">
          {pos && (
            <ReaderLink to={quranPath(Number(pos[1]), Number(pos[2]))} className="text-link">
              {t.openInMushaf}
            </ReaderLink>
          )}
          <a className="text-link" href={q.url} target="_blank" rel="noopener noreferrer">
            {t.originalSource}
          </a>
        </div>
      </div>
      {q.hadith ? (
        <HadithBox q={q} />
      ) : (
        q.kind === 'hadith' &&
        q.grade && (
          <p className="small" lang="ar" dir="rtl">
            {q.grade}
          </p>
        )
      )}
      {q.kind === 'ayah' && q.meaning && <MeaningBlock meaning={q.meaning} textEn={q.text_en} />}
      {q.kind === 'ayah' && !q.meaning && lang !== 'ar' && q.text_en && (
        <div className="section">
          <p className="section-label">{t.meaningAyah}</p>
          <p className="translation" lang="en" dir="ltr">
            {q.text_en}
          </p>
        </div>
      )}
    </article>
  )
}
