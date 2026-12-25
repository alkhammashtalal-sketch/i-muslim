// A matter of more than one view on the name's card (add-on 0072-add157 §2; Talal: «ينكتب إيش هو الصواب: مستحب أو
// كذا، وجنبه العالم أو المرجع مع روابطها الصحيحة الشغالة 100%»). «الشافي» keeps Ibn Baz's words in «معنى الاسم عند
// العلماء» with their link (8104), and under them this box: the badge and the fixed sentence of rule 11, the matter, each
// view in its scholar's own words with who said it (and who reports it), the fatwa or lesson and its link — Ibn Baz,
// Ibn Uthaymeen, then the views they report, in that fixed order, no preference of ours — and the referral. The views
// are Arabic in every interface, like the quotes (add-on 0071-add5 §2.3); the badge, the sentence, the matter, the
// heading over the views, the link and the referral are the interface's own words in the reader's language
// (./strings-khilaf.ts, add-on 0072-add157 §7). A view whose words the card already shows gives its line and link
// without repeating them.
import { useI18n } from '../../../i18n'
import { arabicDigits } from '../../../quran/format'
import { joinOf } from '../arabic-marks'
import type { NameKhilaf, NameView } from './name-day-api'
import { KHILAF } from './strings-khilaf'

/** Digits in the Arabic line in Arabic-Indic («الشريط رقم [٢٠١]»), as the card writes its own (add-on 0072-add23 §4.5). */
const eastern = (t: string) => t.replace(/\d+/g, (m) => arabicDigits(Number(m)))
/** The source line of a view, Arabic, its parts apart by the app's rule (no «·» beside an Arabic-Indic digit, §4.4):
 *  «فتاوى ابن باز · الفتوى ٨١٠٤، حكم التداوي من الأمراض». */
export const viewSource = (v: NameView) =>
  joinOf(...(v.site === 'binbaz.org.sa' ? ['فتاوى ابن باز', `الفتوى ${v.number}`, v.title] : ['موقع ابن عثيمين', v.series ?? '', v.title]).map(eastern))

export function NameKhilafBox({ khilaf, shown = [] }: { khilaf: NameKhilaf; shown?: string[] }) {
  const { t, lang } = useI18n()
  const k = KHILAF[lang]
  // the matter in the reader's language where the data has it (data/disputed-views.json), else the Arabic
  const topic = lang !== 'ar' && khilaf.topic[lang] ? { text: khilaf.topic[lang]!, lang } : { text: khilaf.topic.ar, lang: 'ar' }
  const seen = new Set(shown.map((x) => x.trim()))
  return (
    <div className="nc-khilaf" role="note" data-part="khilaf">
      <p className="nc-khilaf-badge">{t.disputedBadge}</p>
      <p className="nc-khilaf-topic" lang={topic.lang} dir={topic.lang === 'ar' ? 'rtl' : undefined}>
        {topic.text}
      </p>
      <p className="nc-khilaf-fixed">{t.disputedText}</p>
      <p className="nc-khilaf-head">{k.head}</p>
      <div lang="ar" dir="rtl">
        {khilaf.views.map((v, i) => (
          <div key={i} className="nc-view" data-site={v.site} data-view={v.number ?? v.id}>
            <p className="nc-view-line">
              <strong>{v.ruling}</strong> — <span>{v.by + (v.via ? `، ${v.via}` : '')}</span>
            </p>
            {!seen.has(v.quote.trim()) && <p className="nc-view-quote">«{v.quote}»</p>}
            <p className="nc-src">
              <span>{viewSource(v)}</span>{' '}
              <a className="nc-link" href={v.url} target="_blank" rel="noopener noreferrer" lang={lang} dir="auto">
                {k.open}
              </a>
            </p>
          </div>
        ))}
      </div>
      <p className="nc-khilaf-referral">{t.referralBody}</p>
      <p className="nc-khilaf-referral">
        <a className="nc-link" href="https://www.alifta.gov.sa" target="_blank" rel="noopener noreferrer">
          {t.referralButton}
        </a>
      </p>
    </div>
  )
}
