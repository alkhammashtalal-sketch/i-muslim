// A day's sheet in the premium calendar (relay/w1/topics/calendar-premium.md B16 §5; the board's final-day-sheet): the
// day's moon (SunCalc) beside its Hijri name in Amiri and its Gregorian date; the status badge; the evidence in the gilded
// frame, each hadith as data/fasting-days.json holds it, word for word, as the classic sheet shows it (FastingSheet.tsx:
// the heading, «…» round the Arabic, HadeethEnc's translation in the content language where it has one, the grade as a
// green badge, the takhrij, the method 2 line beside it, «اقرأ الحديث كاملًا»); then «موسوعة الأحاديث النبوية المترجمة»;
// the day's occasions and their hadiths as the classic day card shows them (Calendar.tsx EventHadith, from HadeethEnc
// through our server, one per hadith not already shown); and «أضف هذا اليوم إلى تقويم الجهاز» where the phone's calendar
// takes it (DeviceCalendarSheets.tsx AddDaySheet).
// A modal dialog: the page behind it takes no touch and no focus, Tab stays inside it, Escape, the close button and a
// press outside close it, and the focus goes back where it was.
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { IconClose } from '../../../components/Icons'
import { useI18n } from '../../../i18n'
import { hadithPath, navigate } from '../../../quran/route'
import { contentDir } from '../../lang/served'
import { useMethod2 } from '../../method2/m2-load'
import type { CalEvent } from '../../daily/calendar-model'
import { EventHadith } from '../../daily/Calendar'
import { capital, statusOf } from '../../daily/fasting-line'
import { hadithsOf, type FastDay, type FastReason } from '../../daily/fasting-model'
import { BesideLine, FastMark } from '../../daily/FastingSheet'
import { IcCalendar } from '../../daily/icons'
import { DEVCAL } from '../../daily/strings-devcal'
import { FAST } from '../../daily/strings-fasting'
import { TODAY } from '../../daily/strings-today'
import { MoonDisc } from './MoonDisc'

const quoteMarks = (lang: string, q: string) => (lang === 'ar' || lang === 'ur' ? `«${q}»` : lang === 'fr' ? `« ${q} »` : `“${q}”`)

/** The evidence of a fasting day, word for word from data/fasting-days.json (the classic sheet's own texts). */
export function Evidence({ day, onLeave }: { day: FastDay; onLeave?: () => void }) {
  const { lang, content } = useI18n()
  const m2 = useMethod2(lang !== 'ar' ? content : 'ar')
  const s = FAST[lang]
  const t = TODAY[lang]
  const head = (r: FastReason) => (r in t.events ? t.events[r as keyof typeof t.events] : (s.heads[r as keyof typeof s.heads] ?? ''))
  return (
    <>
      {hadithsOf(day).map(({ reason, h }) => {
        const tr = content !== 'ar' ? h.quote[content] : undefined
        return (
          <section key={`${reason}-${h.id}`} className="pe-frame cp-ev" data-reason={reason} data-hadith={h.id} data-testid="cp-evidence">
            <h3 className="cp-ev-head">{head(reason)}</h3>
            <p className="cp-ev-quote" lang="ar" dir="rtl" data-testid="cp-quote">
              {quoteMarks('ar', h.quote.ar)}
            </p>
            {tr && (
              <p className="cp-ev-tr" lang={content} dir={contentDir(content)}>
                {quoteMarks(content, tr)}
              </p>
            )}
            <p className="cp-ev-meta" lang="ar" dir="rtl">
              <span className="cp-grade" data-testid="cp-grade">
                {h.gradeAr}
              </span>
              <span className="cp-attr" data-testid="cp-attr">
                {h.attributionAr}
              </span>
            </p>
            <BesideLine ar={{ grade: h.gradeAr, attribution: h.attributionAr }} m2={m2} lang={content} />
            <a
              className="cp-read"
              href={hadithPath(h.id)}
              data-testid="cp-read"
              onClick={(e) => {
                e.preventDefault()
                onLeave?.()
                navigate(hadithPath(h.id))
              }}
            >
              {s.readWhole}
            </a>
          </section>
        )
      })}
    </>
  )
}

type Props = {
  date: Date
  /** The day's Hijri name («الخميس ١ رجب») and Gregorian date. */
  title: string
  sub: string
  fast: FastDay | null
  events: CalEvent[]
  onClose: () => void
  /** «أضف هذا اليوم إلى تقويم الجهاز», where the phone's calendar takes a day. */
  onAdd?: () => void
  /** B16 add-on 19:10 §3: the day's times, «نويتُ صيامه» or «صمتُ هذا اليوم», the person's occasions (MyCalendar.tsx). */
  mine?: ReactNode
}

/** The premium calendar's sheet: a modal dialog over the page (inert behind it), the focus on the sheet itself and back
 *  where it was after, Escape and a tap outside closing it, Tab kept inside. The day's sheet and «ذكّرني بالصيام». */
export function CpSheet({ head, labelledBy, testId, onClose, children }: { head: ReactNode; labelledBy: string; testId: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const closing = useRef(onClose)
  closing.current = onClose
  useEffect(() => {
    const d = ref.current
    if (!d) return
    const back = document.activeElement as HTMLElement | null
    if (!d.open) {
      try {
        d.showModal()
      } catch {
        d.setAttribute('open', '')
      }
    }
    // the sheet itself takes the focus (Sheet.tsx: no ring drawn round its first button after a tap)
    d.focus({ preventScroll: true })
    return () => {
      if (d.open) d.close()
      back?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className="cp-sheet"
      tabIndex={-1}
      aria-labelledby={labelledBy}
      data-testid={testId}
      onCancel={(e) => {
        e.preventDefault()
        closing.current()
      }}
      onClick={(e) => {
        if (e.target === ref.current) closing.current()
      }}
      onKeyDown={(e) => {
        // Tab stays inside the sheet (the modal dialog makes the page inert; this keeps the browser's own bar out too)
        if (e.key !== 'Tab') return
        const all = [...ref.current!.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]')].filter((x) => x.offsetParent !== null)
        if (!all.length) return
        const first = all[0]
        const last = all[all.length - 1]
        const at = document.activeElement
        if (e.shiftKey && (at === first || at === ref.current)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && at === last) {
          e.preventDefault()
          first.focus()
        }
      }}
    >
      <span className="cp-grab" aria-hidden="true" />
      {head}
      {children}
    </dialog>
  )
}

/** The sheet's head: a medal, the title and its line, the close button. */
export function CpSheetHead({ id, medal, title, sub, onClose, closeId = 'cp-sheet-close' }: { id: string; medal: ReactNode; title: string; sub?: string; onClose: () => void; closeId?: string }) {
  const { t } = useI18n()
  return (
    <div className="cp-sh-head">
      <span className="cp-medal cp-medal-sheet" aria-hidden="true">
        {medal}
      </span>
      <div className="cp-sh-title">
        <h2 id={id}>{title}</h2>
        {sub && <p>{sub}</p>}
      </div>
      <button type="button" className="cp-x" onClick={onClose} aria-label={t.close} data-testid={closeId}>
        <IconClose size={18} />
      </button>
    </div>
  )
}

export function DaySheet({ date, title, sub, fast, events, onClose, onAdd, mine }: Props) {
  const { lang } = useI18n()
  const s = FAST[lang]
  const T = TODAY[lang]
  const titleId = useId()
  const st = fast ? statusOf(fast) : null
  const evidence = fast && (fast.kind || fast.ramadan) ? fast : null
  const shown = new Set(evidence ? hadithsOf(evidence).map((x) => x.h.id) : [])
  // the day's occasions as the classic day card names them, and one hadith per id not already shown above
  const seen = new Set<string>()
  const more = events.filter((e) => !shown.has(e.hadith_id) && !seen.has(e.hadith_id) && seen.add(e.hadith_id))
  return (
    <CpSheet labelledBy={titleId} testId="cp-sheet" onClose={onClose} head={<CpSheetHead id={titleId} medal={<MoonDisc date={date} r={15} />} title={title} sub={sub} onClose={onClose} />}>
      {fast && st && (
        <p className="cp-status" data-testid="cp-status">
          <FastMark kind={fast.kind} />
          <span>{capital(s.status[st])}</span>
        </p>
      )}
      {fast?.sighting && <p className="cp-sighting">{capital(s.sighting)}</p>}
      {evidence && <Evidence day={evidence} onLeave={onClose} />}
      {events.length > 0 && (
        <div className="cp-events" data-testid="cp-events">
          <p className="cp-events-title">{events.map((e) => T.events[e.key as keyof typeof T.events] ?? e.name).join(' · ')}</p>
          {more.map((e) => (
            <EventHadith key={e.key} event={e} />
          ))}
        </div>
      )}
      {(evidence || more.length > 0) && <p className="cp-src">{T.hadithSource}</p>}
      {mine}
      {onAdd && (
        <button type="button" className="cp-cta" data-devcal="day" onClick={onAdd}>
          <IcCalendar />
          <span>{DEVCAL[lang].addDay}</span>
        </button>
      )}
    </CpSheet>
  )
}
