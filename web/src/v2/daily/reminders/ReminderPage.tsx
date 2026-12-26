// /today/reminder/friday|fastBid|fastMonThu|nameDay: the page an optional reminder opens (add-on 0072-add30 §5,
// web/src/native/reminders.ts). The reminder's own line (our words), then its hadith whole from D1 by its id, in its
// gold frame, with HadeethEnc's translation in the reader's language when it has one, the grade and the takhrij as the
// source writes them, and the source line whose sheet holds the link to HadeethEnc (ToolParts HadithBlock); then the
// way on: Surat al-Kahf, the name's page, the calendar. The hadith shows only while REMINDER_VIRTUE is on (reminders.ts). No reminder kind in the address: the home's link instead.
import { lazy, useCallback, useEffect, useState } from 'react'
import { useI18n } from '../../../i18n'
import { quranPath } from '../../../quran/route'
import { REMINDER_TEXT } from '../../../native/reminder-strings'
import { FRIDAY_EVIDENCE, fridaySource, isReminderKind, nameOfRiyadhDay, REMINDER_HADITHS, riyadhDay, type ReminderKind } from '../../../native/reminders'
import { isEidPage, isOccasionId, type EidPage, type OccasionId } from '../../../native/occasions'
import { OccasionPage } from './OccasionPage'
import { getToolHadith, type ToolHadith } from '../api'
import { namePath } from '../names/name-day-api'
import { openToday, Screen } from '../Screen'
import { Failed, HadithBlock, HadithTitle, Loading } from '../ToolParts'
import { NameGloss, useNamesI18n } from '../names/NameGloss'
import { ShareAsCard } from '../../cards/ShareAsCard'
import { shareable } from '../../cards/shareable'
import { ShareHadith } from '../ShareHadith'
import { adab } from '../../hadith/adab'
import { InStyle } from '../../in-style'
import '../tools.css'
import './reminders.css'

// the same page in «حبر» (theme/occasions/ReminderInk.tsx), in a build with VITE_THEME_INK=on, while the reader's style is that one
const ReminderInk = import.meta.env.VITE_THEME_INK === 'on' ? lazy(() => import('../../../theme/occasions/ReminderInk')) : null

export const reminderOfPath = (path: string): ReminderKind | null => {
  const k = path.match(/^\/today\/reminder\/([a-zA-Z]{3,12})\/?$/)?.[1]
  return isReminderKind(k) ? k : null
}

/** A season of the calendar's gentle reminders (add-on 0072-add160 §ب10), or one of the two Eids, at the same
 *  /today/reminder/<id>. */
export const occasionOfPath = (path: string): OccasionId | EidPage | null => {
  const k = path.match(/^\/today\/reminder\/([a-zA-Z]{3,12})\/?$/)?.[1]
  return isOccasionId(k) || isEidPage(k) ? k : null
}

export function ReminderPage() {
  const [season] = useState(() => occasionOfPath(location.pathname))
  return season ? <OccasionPage id={season} /> : <OptionalReminderPage />
}

function OptionalReminderPage() {
  const { lang, content } = useI18n()
  const [kind] = useState(() => reminderOfPath(location.pathname))
  const rt = REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar
  // The hadith only once approved (REMINDER_VIRTUE; REMINDER_HADITHS is empty before): the line and the way on.
  const id = kind ? REMINDER_HADITHS[kind]?.id : undefined
  const [h, setH] = useState<ToolHadith | 'loading' | 'error'>('loading')
  const load = useCallback(() => {
    if (!id) return
    setH('loading')
    getToolHadith(id, content).then(setH, () => setH('error'))
  }, [id, content])
  useEffect(load, [load])

  if (!kind) {
    return (
      <Screen title={rt.nameTitle}>
        <p className="tool-note">
          <a className="text-link" href="/">
            {rt.nameTitle}
          </a>
        </p>
      </Screen>
    )
  }
  const title = kind === 'friday' ? rt.fridayTitle : kind === 'fastBid' ? rt.bidTitle : kind === 'fastMonThu' ? rt.monThuTitle : rt.nameTitle
  const line = kind === 'friday' ? rt.fridayLine : kind === 'fastBid' ? rt.bidDays : kind === 'fastMonThu' ? rt.monThuDays : null
  const note = kind === 'fastBid' || kind === 'fastMonThu' ? rt.fastNote : null
  const name = kind === 'nameDay' ? nameOfRiyadhDay(riyadhDay(Date.now())) : null
  // add-on 0072-add266: outside Arabic, the name's pronunciation and meaning under it, as on the name's own card
  const gloss = useNamesI18n()
  const page = (
    <Screen title={title}>
      <section className="tool-card pad" data-testid="reminder-page" aria-label={title}>
        {line && <p className="tool-note reminder-line">{line}</p>}
        {note && <p className="tool-note">{note}</p>}
        {name && (
          <>
            <p className="reminder-name" lang="ar" dir="rtl" data-testid="reminder-name">
              {name}
            </p>
            <NameGloss name={name} place="head" file={gloss.file} lang={gloss.lang} />
          </>
        )}
        {kind === 'friday' && FRIDAY_EVIDENCE && (
          // Abu Dawud 1047 (add-on 0072-add99 §3): the quote, its grade with who graded it and the book with its number as
          // sunnah.com writes them, the link, and the whole hadith on a tap; Arabic in every language (CLAUDE.md §4).
          <div data-testid="reminder-friday">
            <div className="tool-text">
              <p lang="ar" dir="rtl">
                {adab(`«${FRIDAY_EVIDENCE.friday.quote}»`)}
              </p>
            </div>
            <div className="tool-meta">
              <span className="tool-badge" lang="ar" dir="rtl">
                {FRIDAY_EVIDENCE.friday.gradeAr}
              </span>
              <span className="tool-muted" lang="ar" dir="rtl">
                {fridaySource(FRIDAY_EVIDENCE.friday)}
              </span>
            </div>
            <p className="small">
              <a className="text-link" href={FRIDAY_EVIDENCE.friday.url} target="_blank" rel="noopener noreferrer" data-testid="reminder-friday-link">
                {FRIDAY_EVIDENCE.friday.source}
              </a>
            </p>
            <details className="reminder-whole" data-testid="reminder-friday-whole">
              <summary>{rt.wholeHadith}</summary>
              <div className="tool-text">
                <p lang="ar" dir="rtl">
                  {adab(FRIDAY_EVIDENCE.friday.text)}
                </p>
              </div>
            </details>
            {/* «شارك كبطاقة» (all-pages-1224 §3): the hadith whole */}
            {shareable({ id: null, grade: FRIDAY_EVIDENCE.friday.gradeAr }) && (
              <ShareAsCard testId="friday-cards" make={async () => (await import('../../cards/decks')).fridayDeck(FRIDAY_EVIDENCE!.friday, fridaySource(FRIDAY_EVIDENCE!.friday), lang, title)} />
            )}
          </div>
        )}
        {id &&
          (h === 'loading' ? (
            <Loading />
          ) : h === 'error' ? (
            <Failed className="reminder-lost" onRetry={load} />
          ) : (
            <div data-testid="reminder-hadith">
              <HadithTitle h={h} />
              <HadithBlock h={h} />
              {/* «شارك كبطاقة» (all-pages-1224 §3) */}
              <ShareHadith h={h} title={title} />
            </div>
          ))}
        {/* (the Kahf is a matter of its own after the hadith on the prayer upon the Prophet: its evidence is its own link right under it, and
            the grade over it is not its; the council's sharia critic, 25 December 2026) */}
        <p className={kind === 'friday' ? 'reminder-go is-kahf' : 'reminder-go'}>
          {kind === 'friday' && (
            <>
              <button type="button" className="tool-btn" onClick={() => openToday(quranPath(18))}>
                {rt.openKahf}
              </button>
              {/* Surat al-Kahf on Friday: the Dorar's page alone, no grade and no text kept here (add-on 0072-add99 §3). */}
              {FRIDAY_EVIDENCE && (
                <a className="text-link reminder-dorar" href={FRIDAY_EVIDENCE.kahf.url} target="_blank" rel="noopener noreferrer" lang="ar" dir="rtl" data-testid="reminder-kahf-dorar">
                  {FRIDAY_EVIDENCE.kahf.labelAr}
                </a>
              )}
            </>
          )}
          {kind === 'nameDay' && (
            <button type="button" className="tool-btn" onClick={() => openToday(namePath())}>
              {rt.openName}
            </button>
          )}
          {(kind === 'fastBid' || kind === 'fastMonThu') && (
            <button type="button" className="tool-btn" onClick={() => openToday('/today/calendar')}>
              {rt.openCalendar}
            </button>
          )}
        </p>
      </section>
    </Screen>
  )
  // the frame of a daily screen or the ink's, round the one section
  return ReminderInk ? <InStyle ink={<ReminderInk title={title}>{page.props.children}</ReminderInk>} ornate={page} /> : page
}
