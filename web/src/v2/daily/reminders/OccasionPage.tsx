// /today/reminder/<season>: the page a gentle calendar reminder opens (add-on 0072-add160 §ب10, native/occasions.ts).
// The season's name (the calendar's own), the calendar's line «بحسب التقويم، والعبرة بإعلان الرؤية» (the app does not
// choose between sightings), then each hadith of its merit whole from D1 by its id, in its frame, with HadeethEnc's
// translation in the reader's language where it has one, the grade and the takhrij as written, the language row's
// beside them, and the source line whose sheet holds the link (ToolParts HadithBlock). Where the fasting calendar quotes
// a part of the same hadith (data/fasting-days.json), that part is marked, the text unchanged. Then the calendar.
import { lazy, Suspense, useEffect, useState } from 'react'
import type { Lang } from '../../../../../shared/api'
import { useI18n } from '../../../i18n'
import { REMINDER_TEXT } from '../../../native/reminder-strings'
import { EID_PAGES, isEidPage, occasionOf, type EidPage, type Occasion, type OccasionId } from '../../../native/occasions'
import { getToolHadith, type ToolHadith } from '../api'
import { FAST_HADITHS } from '../fasting-model'
import { openToday, Screen } from '../Screen'
import { FAST } from '../strings-fasting'
import { TODAY } from '../strings-today'
import { Failed, HadithBlock, HadithTitle, Loading } from '../ToolParts'
import { VIRTUE_TEXT } from '../adhkar/strings-virtue'
import { getSharhM2, type SharhFile } from '../../hadith/sharh-m2'
import { SharhM2 } from '../../hadith/SharhM2'
import { ShareHadith } from '../ShareHadith'
import { InStyle } from '../../in-style'
import { titleInText } from './title-in-text'
import '../tools.css'
import './reminders.css'

/** The fasting calendar's verbatim quote of this hadith for the season, if it quotes the same one. */
const quoteOf = (o: Pick<Occasion, 'fast'>, id: string) => {
  const f = o.fast ? FAST_HADITHS[o.fast] : undefined
  return f && f.id === id ? [f.quote.ar] : []
}

/** What stands under a hadith the Encyclopedia has not in the reader's language, where we have no «معناه» of it either: that it has
 *  none yet, in the words the adhkar say it with (adhkar/Virtue.tsx), so the Arabic is never left alone with nothing said (CLAUDE.md
 *  §1, the first rule). Null in Arabic, or with a translation. */
export const untranslated = (lang: Lang, content: string, h: Pick<ToolHadith, 'translation'>): string | null =>
  lang === 'ar' || content === 'ar' || h.translation ? null : VIRTUE_TEXT[lang].noApprovedText

/** How long the reader looks at the Arabic alone while the explanation is on its way: a little past the app's own limit on a line, eight
 *  seconds, after which it answers from its copy (native/offline.ts), so there the note never shows for a moment before it. */
const MEANING_WAIT_MS = 10_000

export function OneHadith({ o, id, title }: { o: Pick<Occasion, 'fast'>; id: string; title: string }) {
  const { lang, content } = useI18n()
  const [h, setH] = useState<ToolHadith | 'loading' | 'error'>('loading')
  const [again, setAgain] = useState(0)
  // our reviewed «معناه», its explanation translated and marked, as under the day's hadith (home/DayCard.tsx): undefined while it is
  // read, and kept with the hadith and the language it was asked for, so another language's never stands here
  const [got, setGot] = useState<{ key: string; file: SharhFile | null } | null>(null)
  const key = `${content}/${id}`
  const meaning = got?.key === key ? got.file : undefined
  useEffect(() => {
    // an answer that comes after the language has changed is not this page's
    let here = true
    setH('loading')
    getToolHadith(id, content).then((v) => here && setH({ ...v, highlights: quoteOf(o, id) }), () => here && setH('error'))
    return () => {
      here = false
    }
  }, [id, content, o, again])
  const bare = typeof h === 'object' && !!untranslated(lang, content, h)
  useEffect(() => {
    if (!bare) return
    let here = true
    // no answer yet on a slow line: that there is no translation is said meanwhile, and the explanation takes its place when it comes
    const late = setTimeout(() => setGot((g) => (g?.key === key ? g : { key, file: null })), MEANING_WAIT_MS)
    void getSharhM2(id, content).then((file) => here && setGot({ key, file }))
    return () => {
      here = false
      clearTimeout(late)
    }
  }, [bare, id, content, key])
  if (h === 'loading') return <Loading />
  // (in the hadith's own place on the page's card, set apart from the next as the hadiths are)
  if (h === 'error') return <Failed className="occ-hadith" onRetry={() => setAgain((n) => n + 1)} />
  const none = untranslated(lang, content, h)
  return (
    <div className="occ-hadith" data-testid={`occasion-hadith-${id}`}>
      <OwnTitle h={h} />
      <HadithBlock h={h} trGrade>
        {none && meaning?.rows.sharh && <SharhM2 file={meaning} row={meaning.rows.sharh} field="sharh" named withSource />}
        {none && meaning !== undefined && !meaning?.rows.sharh && (
          <p className="tool-note" data-testid="occasion-untranslated">
            {none}
          </p>
        )}
      </HadithBlock>
      {/* «شارك كبطاقة» (all-pages-1224 §3): the page's hadith under the occasion's name; to a screen reader, which hadith */}
      <ShareHadith h={h} title={title} trGrade which />
    </div>
  )
}

/** The hadith's title, a quiet line, only where its words are not the text's own (title-in-text.ts): the title as it is shown, in
 *  the reader's language with the translation under the Arabic, or in Arabic. */
function OwnTitle({ h }: { h: ToolHadith }) {
  const { lang } = useI18n()
  const tr = lang !== 'ar' && h.translation?.title ? h.translation : undefined
  if (tr ? titleInText(tr.title, tr.text) : titleInText(h.title, h.text)) return null
  return (
    <div className="occ-title">
      <HadithTitle h={h} />
    </div>
  )
}

/** What the page says: its title, its hadiths, and whether it is an Eid's (opened from its own day, announced: no «بحسب
 *  التقويم»). Read by both designs. */
export function useOccasionPage(id: OccasionId | EidPage) {
  const { lang } = useI18n()
  const eid = isEidPage(id) ? id : null
  const o: Pick<Occasion, 'hadiths' | 'fast'> & { calendar: Occasion['calendar'] | 'eid_fitr' | 'eid_adha' } = eid ? EID_PAGES[eid] : occasionOf(id as OccasionId)
  return { lang, eid, o, title: TODAY[lang].events[o.calendar], rt: REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar }
}

// In the premium design (polish/times/OccasionPremium.tsx), in a build with VITE_POLISH_TIMES=on only: read where it is written, as
// the Ramadan page's (RamadanPage.tsx); off, the branch is dead code and its chunk is not in the build.
const Premium = import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../polish/times/OccasionPremium')) : null
// and in «حبر» (theme/occasions/OccasionInk.tsx), in a build with VITE_THEME_INK=on, while the reader's style is that one
const OccasionInk = import.meta.env.VITE_THEME_INK === 'on' && import.meta.env.VITE_POLISH_TIMES === 'on' ? lazy(() => import('../../../theme/occasions/OccasionInk')) : null

export function OccasionPage({ id }: { id: OccasionId | EidPage }) {
  if (import.meta.env.VITE_POLISH_TIMES === 'on' && Premium) {
    const page = (
      <Suspense fallback={null}>
        <Premium id={id} />
      </Suspense>
    )
    return OccasionInk ? <InStyle ink={<OccasionInk id={id} />} ornate={page} /> : page
  }
  return <OccasionBefore id={id} />
}

function OccasionBefore({ id }: { id: OccasionId | EidPage }) {
  const { lang, eid, o, title, rt } = useOccasionPage(id)
  return (
    <Screen title={title}>
      <section className="tool-card pad" data-testid="occasion-page" aria-label={title}>
        {!eid && <p className="tool-note">{FAST[lang].sighting}</p>}
        {o.hadiths.map((x) => (
          <OneHadith key={x.id} o={o} id={x.id} title={title} />
        ))}
        <p className="reminder-go">
          <button type="button" className="tool-btn" onClick={() => openToday('/today/calendar')}>
            {rt.openCalendar}
          </button>
        </p>
      </section>
    </Screen>
  )
}
