// The khatma's hadiths under its length (add-ons 0072-add154 §٢, 0072-add163 §٢.1, 0072-add165 §١; board E1): «اقرأ
// القرآن في شهر… فاقرأه في سبع ولا تزد على ذلك» (al-Bukhari 5054) and «لا يفقه / لم يفقه من قرأ القرآن في أقل من ثلاث»
// (Abu Dawud 1394, al-Tirmidhi 2949), as Talal copied them from sunnah.com's pages (./pending.ts): the text, its grade
// with who graded it, the narrator, the book and number, and the page. None of them is in HadeethEnc, so no human
// translation is beside them: the Arabic in every language, as the Friday reminder's sunnah.com hadith (CLAUDE.md §4;
// never machine translated). Then Ibn Rajab's words on reading more in the virtuous times («لطائف المعارف», add-on
// 0072-add163 §٢.2), attributed to him with the page's link; the app's least length stays three days.
import { useI18n } from '../../i18n'
import { num } from '../daily/format'
import { IcCheckBadge } from '../daily/icons'
import { adab } from '../hadith/adab'
import { PENDING } from './pending'
import { WIRD_PLAN } from './strings-plan'
import { countSepOf } from '../../i18n/digits'

export function KhatmaHadiths() {
  const { lang } = useI18n()
  const P = WIRD_PLAN[lang]
  if (!PENDING.khatma.length) return null
  const r = PENDING.ibnRajab
  return (
    <div className="wd-khatma-hadiths" data-testid="khatma-hadiths">
      {PENDING.khatma.map((h) => (
        <figure key={h.source} className="dt-hadith" data-source={h.source}>
          <blockquote className="dt-hadith-text" lang="ar" dir="rtl">
            {adab(h.text)}
          </blockquote>
          <figcaption className="dt-hadith-meta">
            <span className="dt-grade" lang="ar" dir="rtl">
              <IcCheckBadge />
              {h.grade}
            </span>
            <span className="dt-muted" lang="ar" dir="rtl">
              {h.rawi}
              {countSepOf('ar')}
              {h.book} {num(h.number, 'ar')}
            </span>
          </figcaption>
          <a className="dt-source" href={h.source} target="_blank" rel="noopener noreferrer">
            <span className="dt-source-text">sunnah.com</span>
          </a>
        </figure>
      ))}
      {r && (
        <figure className="dt-hadith wd-ibn-rajab" data-testid="khatma-ibn-rajab">
          <figcaption className="dt-row-sub">{P.ibnRajabTimes}</figcaption>
          <blockquote className="dt-hadith-text" lang="ar" dir="rtl">
            {adab(r.text)}
          </blockquote>
          <a className="dt-source" href={r.url} target="_blank" rel="noopener noreferrer">
            <span className="dt-source-text" lang="ar" dir="rtl">
              {[r.author, r.book, num(r.page, 'ar')].join(countSepOf('ar'))}
            </span>
          </a>
        </figure>
      )}
    </div>
  )
}
