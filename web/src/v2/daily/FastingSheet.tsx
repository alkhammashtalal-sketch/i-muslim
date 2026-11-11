// The evidence of a fasting day (add-on 0072-add156 §2), opened by a tap on a marked day in the calendar or on the
// «غدًا» line under the date card: what the day is («يُستحب صيامه», «لا يُصام», «يُكره إفراده…»), then each hadith in
// two lines, its words and its grade with the takhrij, as data/fasting-days.json holds them from HadeethEnc (the Arabic
// always; HadeethEnc's own translation in the reader's content language when it has one, never a machine one), and
// «اقرأ الحديث كاملًا» to the hadith's page in the app (its whole text, references and HadeethEnc's link). No ruling of
// ours: the hadith says what it says.
import { Sheet } from '../../components/Sheet'
import { useI18n } from '../../i18n'
import { hadithPath, navigate } from '../../quran/route'
import { contentDir } from '../lang/served'
import { capital, statusOf } from './fasting-line'
import { hadithsOf, type FastDay, type FastReason } from './fasting-model'
import { FAST } from './strings-fasting'
import { TODAY } from './strings-today'
import './today.css'
import { sepOf } from './arabic-marks'
import { lineBeside, type Method2File } from '../method2/m2-model'
import { useMethod2 } from '../method2/m2-load'
import { M2Mark } from '../method2/M2Mark'

/** The small mark of a day's kind, as in the calendar's cells and legend. */
export function FastMark({ kind }: { kind: FastDay['kind'] }) {
  if (kind === 'recommended') return <span className="dt-cal-dot is-legend" aria-hidden="true" />
  if (kind === 'not') return <span className="dt-cal-mark is-not is-legend" aria-hidden="true" />
  if (kind === 'single') return <span className="dt-cal-mark is-single is-legend" aria-hidden="true" />
  return null
}

const quoteMarks = (lang: string, q: string) => (lang === 'ar' || lang === 'ur' ? `«${q}»` : lang === 'fr' ? `« ${q} »` : `“${q}”`)

/** The grade and takhrij in the reader's language under the Arabic line: the reviewed method 2 line, marked «ترجمة
 *  آلية» (add-on 0072-add163 §ب; data/fasting-days.json holds no HadeethEnc wording of them); nothing otherwise. */
function BesideLine({ ar, m2, lang }: { ar: { grade: string; attribution: string }; m2: Method2File | null; lang: string }) {
  const b = lineBeside(ar, null, m2, lang)
  if (!b) return null
  return (
    <p className="dt-fast-meta m2-line" lang={lang} dir={contentDir(lang)} data-machine="" data-testid="fast-m2">
      {[b.grade, b.attribution].filter(Boolean).join(sepOf(lang))}
      <M2Mark />
    </p>
  )
}

export function FastingSheet({ open, onClose, title, day }: { open: boolean; onClose: () => void; title: string; day: FastDay | null }) {
  const { lang, content } = useI18n()
  const m2 = useMethod2(open && lang !== 'ar' ? content : 'ar')
  const s = FAST[lang]
  const t = TODAY[lang]
  const head = (r: FastReason) => (r in t.events ? t.events[r as keyof typeof t.events] : (s.heads[r as keyof typeof s.heads] ?? ''))
  const st = day ? statusOf(day) : null
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {day && (
        <div className="dt-fast" data-fast={day.kind ?? (day.ramadan ? 'ramadan' : 'none')}>
          {st ? (
            <p className="dt-fast-status">
              <FastMark kind={day.kind} />
              <span>{capital(s.status[st])}</span>
            </p>
          ) : null}
          {day.sighting && <p className="dt-fast-sighting">{capital(s.sighting)}</p>}
          {hadithsOf(day).map(({ reason, h }) => {
            const tr = content !== 'ar' ? h.quote[content] : undefined
            return (
              <section key={`${reason}-${h.id}`} className="dt-fast-hadith" data-reason={reason} data-hadith={h.id}>
                <h3 className="dt-fast-head">{head(reason)}</h3>
                <p className="dt-fast-quote" lang="ar" dir="rtl">
                  {quoteMarks('ar', h.quote.ar)}
                </p>
                {tr && (
                  <p className="dt-fast-tr" lang={content} dir={contentDir(content)}>
                    {quoteMarks(content, tr)}
                  </p>
                )}
                <p className="dt-fast-meta" lang="ar" dir="rtl">
                  {h.gradeAr} · {h.attributionAr}
                </p>
                <BesideLine ar={{ grade: h.gradeAr, attribution: h.attributionAr }} m2={m2} lang={content} />
                <a
                  className="dt-fast-read"
                  href={hadithPath(h.id)}
                  onClick={(e) => {
                    e.preventDefault()
                    onClose()
                    navigate(hadithPath(h.id))
                  }}
                >
                  {s.readWhole}
                </a>
              </section>
            )
          })}
          <p className="dt-fast-source">{t.hadithSource}</p>
        </div>
      )}
    </Sheet>
  )
}
