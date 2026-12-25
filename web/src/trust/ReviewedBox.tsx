import { useEffect, useState, type ReactNode } from 'react'
import type { Meaning } from '../../../shared/api'
import { Rose } from '../components/Ornaments'
import { useI18n } from '../i18n'
import { fmt, numFmt } from '../quran/format'
import { namedTranslator, quranEncUrl } from '../quran/meaning-credit'
import { getMukhtasar, type Mukhtasar } from '../quran/mukhtasar'
import { getReviewed, hadithHumanOf, type Reviewed } from '../quran/reviewed'
import { tafsirPlace, translatorFootnotes, type Footnotes, type PlaceItem } from '../quran/tafsir-place'
import { getTranslatorNotes } from '../quran/translator-notes'
import { getSaadiTranslation, type SaadiTranslation } from '../quran/saadi-translation'
import { contentDir } from '../v2/lang/served'
import { READING } from '../v2/reading/strings'
import { TOOLS, fill } from '../v2/daily/strings-tools'
import { versionText } from '../v2/update/version-text'
import './trust.css'
import { numberLocale } from '../i18n/digits'

/** What the panel shows in the tafsir's place in the reader's language, once every source has answered (`resolved`).
 *  Shared by ReviewedBox and the ayah panel's «الترجمة قيد التنفيذ» line (add-on 0072-add241 §1): the getters keep their
 *  answers, so asking twice reads nothing twice. */
export function useTafsirPlace(id: string, meaning?: Meaning | null) {
  // Al-Mukhtasar in the content language (reply 0033 §أ1); the reviewed translation of al-Muyassar in the interface's.
  const { lang, content } = useI18n()
  const key = `${id}|${lang}|${content}`
  const [found, setFound] = useState<{ key: string; r: Reviewed | null; mx: Mukhtasar | null; other: Footnotes | null; sx: SaadiTranslation | null } | null>(null)

  useEffect(() => {
    let alive = true
    Promise.all([getMukhtasar(id, content), getReviewed(id, lang), getTranslatorNotes(id, content), getSaadiTranslation(id, content)]).then(
      ([mx, r, other, sx]) => alive && setFound({ key, r, mx, other, sx }),
    )
    return () => {
      alive = false
    }
  }, [id, lang, content, key])

  const r = found?.key === key ? found.r : null
  const mx = found?.key === key ? found.mx : null
  const sx = found?.key === key ? found.sx : null
  // The footnotes count once the server has answered for al-Mukhtasar, so the button never flickers.
  const fn: Footnotes | null = found?.key === key && meaning?.lang === content ? translatorFootnotes(meaning) : null
  // another translation's footnotes (decision 11: Swahili, Al-Barwani's), never the same as the shown one's
  const other = found?.key === key && found.other && found.other.source_key !== fn?.source_key ? found.other : null
  const shown = tafsirPlace({ mukhtasar: !!mx, saadi: !!sx, footnotes: !!fn, otherNotes: !!other, reviewed: !!r })
  return { key, resolved: found?.key === key, r, mx, sx, fn, other, shown }
}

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
 *  one (quran/tafsir-place.ts).
 *  Decision 10 (decisions-1.3): al-Saʿdi's tafsir in the reader's language where QuranEnc publishes a human
 *  translation of it, verbatim, titled «تفسير السعدي» with the badge «ترجمة بشرية» (never «ترجمة آلية»), QuranEnc's
 *  version and the translation's link: after al-Mukhtasar, else first. */
export function ReviewedBox({ id, sourceUrl, meaning }: { id: string; sourceUrl?: string; meaning?: Meaning | null }) {
  const { t, lang } = useI18n()
  const { key, r, mx, sx, fn, other, shown } = useTafsirPlace(id, meaning)
  const [openKey, setOpenKey] = useState<string | null>(null)
  if (!shown.length) return null
  if (openKey !== key)
    return (
      <button type="button" className="btn explain-btn" onClick={() => setOpenKey(key)}>
        <Rose size={22} />
        {t.explainMine}
      </button>
    )
  const mukhtasar = mx && (
    <section key="mukhtasar" className="explain-box" aria-label={t.mukhtasarTitle}>
      <p className="section-label explain-title">{t.mukhtasarTitle}</p>
      <p className="explanation" lang={mx.lang} dir={contentDir(mx.lang)}>
        {mx.text}
      </p>
      {mx.source === 'quranenc' && mx.source_key ? (
        <a className="text-link" href={quranEncUrl(mx.source_key, lang)} target="_blank" rel="noopener noreferrer">
          {t.mukhtasarPublisher} · {fmt(t.quranEncEdition, { v: versionText(mx.version ?? '', lang) })}
        </a>
      ) : (
        <a className="text-link" href="https://mokhtasr.com" target="_blank" rel="noopener noreferrer">
          {t.mukhtasarSource}
        </a>
      )}
    </section>
  )
  const saadi = sx && (
    <section key="saadi" className="explain-box saadi-translation" aria-label={READING[lang].srcSaadi} data-testid="saadi-translation">
      <p className="section-label explain-title">{READING[lang].srcSaadi}</p>
      <div className="badges">
        <span className="badge">{t.humanTranslationTag}</span>
      </div>
      <p className="explanation" lang={sx.lang} dir={contentDir(sx.lang)}>
        {sx.text}
      </p>
      <a className="text-link" href={quranEncUrl(sx.source_key, lang)} target="_blank" rel="noopener noreferrer">
        {fmt(t.quranEncEdition, { v: versionText(sx.version ?? '', lang) })}
      </a>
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
        {fmt(t.quranEncEdition, { v: versionText(f.version ?? '', lang) })}
      </a>
    </section>
  )
  // Gregorian named: Thai's own default is the Buddhist era (2569 for 2026)
  const date = r ? new Intl.DateTimeFormat(numberLocale(lang, { ca: 'gregory' }), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${r.reviewed_at}T12:00:00`)) : ''
  const reviewed = r && (
    <section key="reviewed" className="explain-box" aria-label={t.reviewedTitle}>
      <p className="section-label explain-title">{t.reviewedTitle}</p>
      <div className="badges">
        <span className="badge">{t.reviewedTag}</span>
        <span className="badge">{date}</span>
      </div>
      <p className="explanation" lang={lang} dir={lang === 'ur' ? 'rtl' : 'ltr'}>
        {r.text}
      </p>
      {hadithHumanOf(r).map((h) => (
        <figure key={`${h.hadith}|${h.ar}`} className="hadith-human" data-testid="hadith-human">
          <blockquote className="hadith-human-ar" lang="ar" dir="rtl">
            {h.ar}
          </blockquote>
          <div className="badges">
            <span className="badge">{t.humanTranslationTag}</span>
          </div>
          <p className="explanation" lang={h.lang} dir={contentDir(h.lang)}>
            {h.text}
          </p>
          {/* the encyclopedia's name and the hadith's number in the interface language, as the names screen gives them
              (review 31: no Latin inside the Arabic interface, CLAUDE.md §8) */}
          <a className="text-link" href={h.url} target="_blank" rel="noopener noreferrer">
            {TOOLS[lang].hadithSource} · {fill(TOOLS[lang].hadithNo, { n: numFmt(lang)(Number(h.hadith)) })}
          </a>
        </figure>
      ))}
      {sourceUrl && (
        <a className="text-link" href={sourceUrl} target="_blank" rel="noopener noreferrer">
          {t.muyassarSource}
        </a>
      )}
    </section>
  )
  const of: Record<PlaceItem, ReactNode> = {
    mukhtasar,
    saadi,
    footnotes: fn && box(fn, 'translator-footnotes'),
    otherNotes: other && box(other, 'other-translator-footnotes'),
    reviewed,
  }
  return <>{shown.map((x) => of[x])}</>
}
