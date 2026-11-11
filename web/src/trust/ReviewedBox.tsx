import { useEffect, useState } from 'react'
import type { Meaning } from '../../../shared/api'
import { Rose } from '../components/Ornaments'
import { useI18n } from '../i18n'
import { fmt } from '../quran/format'
import { namedTranslator, quranEncUrl } from '../quran/meaning-credit'
import { getMukhtasar, type Mukhtasar } from '../quran/mukhtasar'
import { getReviewed, type Reviewed } from '../quran/reviewed'
import { tafsirPlace, translatorFootnotes, type Footnotes } from '../quran/tafsir-place'
import { getTranslatorNotes } from '../quran/translator-notes'
import { contentDir } from '../v2/lang/served'
import './trust.css'
import { numberLocale } from '../i18n/digits'

/** «اشرح لي بلغتي» outside Arabic, for an ayah (command 21): shown only when a reviewed translation of al-Muyassar was
 *  published for it in this language (the button appears once the file has answered, so it never flickers). The text
 *  is the translation as published, labelled machine translation that passed an independent review, with its source.
 *  Al-Mukhtasar in the reader's language comes first when the server has it: from QuranEnc under its published terms
 *  (reply 0031-add14 §3), credited «المختصر في تفسير القرآن الكريم · مركز تفسير للدراسات القرآنية · موسوعة القرآن
 *  الكريم، الإصدار X» with its link, not labelled machine translation (the publisher's own translation); otherwise
 *  the reviewed translation of al-Muyassar.
 *  Since add-on 0072-add160 §أ1 (Talal's order: al-Mukhtasar, else a QuranEnc translation's human footnotes, else
 *  al-Muyassar translated): where the language has no al-Mukhtasar, the footnotes of its QuranEnc meaning on this ayah
 *  (`meaning`, as the panel received it) come first, verbatim, credited «الحواشي · <translator>» with the
 *  encyclopedia's version and the translation's link; the reviewed translation of al-Muyassar follows where there is
 *  one (quran/tafsir-place.ts). */
export function ReviewedBox({ id, sourceUrl, meaning }: { id: string; sourceUrl?: string; meaning?: Meaning | null }) {
  // Al-Mukhtasar in the content language (reply 0033 §أ1); the reviewed translation of al-Muyassar in the interface's.
  const { t, lang, content } = useI18n()
  const key = `${id}|${lang}|${content}`
  const [found, setFound] = useState<{ key: string; r: Reviewed | null; mx: Mukhtasar | null; other: Footnotes | null } | null>(null)
  const [openKey, setOpenKey] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([getMukhtasar(id, content), getReviewed(id, lang), getTranslatorNotes(id, content)]).then(([mx, r, other]) => alive && setFound({ key, r, mx, other }))
    return () => {
      alive = false
    }
  }, [id, lang, content, key])

  const r = found?.key === key ? found.r : null
  const mx = found?.key === key ? found.mx : null
  // The footnotes count once the server has answered for al-Mukhtasar, so the button never flickers.
  const fn: Footnotes | null = found?.key === key && meaning?.lang === content ? translatorFootnotes(meaning) : null
  // another translation's footnotes (decision 11: Swahili, Al-Barwani's), never the same as the shown one's
  const other = found?.key === key && found.other && found.other.source_key !== fn?.source_key ? found.other : null
  const shown = tafsirPlace({ mukhtasar: !!mx, footnotes: !!fn, otherNotes: !!other, reviewed: !!r })
  if (!shown.length) return null
  if (openKey !== key)
    return (
      <button type="button" className="btn explain-btn" onClick={() => setOpenKey(key)}>
        <Rose size={22} />
        {t.explainMine}
      </button>
    )
  if (shown[0] === 'mukhtasar' && mx)
    return (
      <section className="explain-box" aria-label={t.mukhtasarTitle}>
        <p className="section-label explain-title">{t.mukhtasarTitle}</p>
        <p className="explanation" lang={mx.lang} dir={contentDir(mx.lang)}>
          {mx.text}
        </p>
        {mx.source === 'quranenc' && mx.source_key ? (
          <a className="text-link" href={quranEncUrl(mx.source_key, lang)} target="_blank" rel="noopener noreferrer">
            {t.mukhtasarPublisher} · {fmt(t.quranEncEdition, { v: mx.version ?? '' })}
          </a>
        ) : (
          <a className="text-link" href="https://mokhtasr.com" target="_blank" rel="noopener noreferrer">
            {t.mukhtasarSource}
          </a>
        )}
      </section>
    )
  const box = (f: Footnotes, testId: string) => (
    <section key={testId} className="explain-box translator-notes" aria-label={`${t.meaningFootnotes} · ${namedTranslator(f) ?? f.translator}`} data-testid={testId}>
      <p className="section-label explain-title">
        {t.meaningFootnotes} · <bdi>{namedTranslator(f) ?? f.translator}</bdi>
      </p>
      <p className="explanation" lang={f.lang} dir={contentDir(f.lang)}>
        {f.text}
      </p>
      <a className="text-link" href={quranEncUrl(f.source_key, lang)} target="_blank" rel="noopener noreferrer">
        {fmt(t.quranEncEdition, { v: f.version ?? '' })}
      </a>
    </section>
  )
  const parts = [fn && shown.includes('footnotes') && box(fn, 'translator-footnotes'), other && shown.includes('otherNotes') && box(other, 'other-translator-footnotes')].filter(Boolean)
  const notes = parts.length ? <>{parts}</> : null
  if (!r) return notes || null
  // Gregorian named: Thai's own default is the Buddhist era (2569 for 2026)
  const date = new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${r.reviewed_at}T12:00:00`))
  const reviewed = (
    <section className="explain-box" aria-label={t.reviewedTitle}>
      <p className="section-label explain-title">{t.reviewedTitle}</p>
      <div className="badges">
        <span className="badge">{t.reviewedTag}</span>
        <span className="badge">{date}</span>
      </div>
      <p className="explanation" lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
        {r.text}
      </p>
      {sourceUrl && (
        <a className="text-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
          {t.muyassarSource}
        </a>
      )}
    </section>
  )
  return notes ? (
    <>
      {notes}
      {reviewed}
    </>
  ) : (
    reviewed
  )
}
