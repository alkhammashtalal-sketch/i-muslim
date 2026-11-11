// The place of the khatma's two hadiths under its length (add-ons 0072-add154 §٢, 0072-add163 §٢.1): «اقرأ القرآن في
// شهر… في سبع ولا تزد» and «لم يفقه من قرأ القرآن في أقل من ثلاث». Neither is in our data, and the coordinator's file
// is not on this Mac (11 November): the slot (./hadiths.ts `PENDING.khatma`) is empty and nothing is drawn. When the
// file's text is in the data (copied from it letter by letter, with its book, number and grade), it shows here with
// no change to this file. Ibn Rajab's words on the virtuous times likewise (`PENDING.ibnRajab`), only from a fixed
// source with its link.
import { useI18n } from '../../i18n'
import { PENDING } from './pending'

export function KhatmaHadiths() {
  const { lang } = useI18n()
  if (!PENDING.khatma.length) return null
  return (
    <div className="wd-khatma-hadiths" data-testid="khatma-hadiths">
      {PENDING.khatma.map((h) => (
        <figure key={`${h.book}-${h.number}`} className="dt-hadith">
          <blockquote className="dt-hadith-text" lang="ar" dir="rtl">
            {h.text}
          </blockquote>
          <figcaption className="dt-hadith-meta">
            <span className="dt-grade" lang="ar" dir="rtl">
              {h.grade}
            </span>
            <span className="dt-muted" lang="ar" dir="rtl">
              {h.book} {h.number.toLocaleString(lang === 'ar' ? 'ar-SA' : 'en')}
            </span>
          </figcaption>
        </figure>
      ))}
    </div>
  )
}
