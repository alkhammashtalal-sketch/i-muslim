// A hadith of «يومك وحفظك» as our data has it (./hadiths.ts): the Arabic in Amiri, HadeethEnc's own translation in the
// reader's language (else its English, else a line saying so), the grade and attribution as written, the al-Bukhari
// and Muslim numbers of its references, and its number in HadeethEnc, which opens it in the app.
import { useI18n } from '../../i18n'
import { navigate, hadithPath } from '../../quran/route'
import { contentDir } from '../lang/served'
import { fill, num } from '../daily/format'
import { IcBook, IcCheckBadge, IcChevron } from '../daily/icons'
import { adab } from '../hadith/adab'
import { trFor, type Quote } from './hadiths'
import { sahihLine } from './sahih'

import { WIRD_PLAN } from './strings-plan'

export function HadithQuote({ q, text, testId }: { q: Quote; text?: string; testId?: string }) {
  const { lang } = useI18n()
  const W = WIRD_PLAN[lang]
  const t = trFor(q.tr, lang)
  const shown = text ?? q.text
  const sahih = sahihLine(q, lang)
  return (
    <figure className="wd-hadith dt-hadith" data-testid={testId} data-hadith={q.id}>
      <blockquote className="dt-hadith-text wd-hadith-text" lang="ar" dir="rtl">
        {/* (its «…» on its last word's line, so a last line of the two is seen as the one word it is, and is not left alone) */}
        {adab(shown !== q.text ? `${shown}\u00a0…` : shown)}
      </blockquote>
      {/* the translation only when the whole hadith is shown (a part of it has no translation of its own) */}
      {lang !== 'ar' &&
        (!t?.tr.hadeeth ? (
          <p className="dt-note wd-note">{W.noTranslation}</p>
        ) : shown === q.text ? (
          <p className="dt-hadith-tr" lang={t.lang} dir={contentDir(t.lang)}>
            {t.tr.hadeeth}
          </p>
        ) : null)}
      <figcaption className="dt-hadith-meta">
        <span className="dt-grade" lang="ar" dir="rtl">
          <IcCheckBadge />
          {q.grade}
        </span>
        <span className="dt-muted" lang="ar" dir="rtl">
          {q.attribution}
        </span>
        {t && t.tr.grade !== q.grade && (
          <span className="dt-muted" lang={t.lang} dir={contentDir(t.lang)}>
            {t.tr.grade} · {t.tr.attribution}
          </span>
        )}
        {sahih && <span className="dt-muted">{sahih}</span>}
      </figcaption>
      <a
        className="dt-source"
        href={hadithPath(q.id)}
        onClick={(e) => {
          e.preventDefault()
          navigate(hadithPath(q.id))
        }}
      >
        <span className="dt-source-ic">
          <IcBook size={15} />
        </span>
        <span className="dt-source-text">{fill(W.hadeethEncNo, { id: num(Number(q.id), lang) })}</span>
        <IcChevron />
      </a>
    </figure>
  )
}
