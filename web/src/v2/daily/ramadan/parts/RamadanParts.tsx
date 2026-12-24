// The Ramadan page's sections under its head (Ramadan 1.4.0; r140/spec.md §3–§4, the boards approved 24 December
// 11:36), one order for both styles of the interface: «عند الإفطار» ← «منبّه السحور» and «أذكار الصيام» beside it ←
// «ختمة رمضان»; then the page's own table. Each section is one frame with nothing framed inside it (CLAUDE.md §8).
// What each shows is decided in model.ts; the ink style draws these same states (useRamadanParts) and words.
//   - «عند الإفطار»: the iftar's dhikr as «أذكار المواقف» shows it (DhikrBody, HadeethEnc 65511 with its grade and its
//     takhrij), open from Asr to Isha on a day of Ramadan and folded otherwise; the person's own tap wins;
//   - «منبّه السحور»: its state, opening its controls (native/SuhoorSettings.tsx); in the app only;
//   - «ختمة رمضان»: in Ramadan, the plan over «وردي» itself (khatma.ts), its pages today, and its reminder as a goal.
import { useEffect, useMemo, useRef, useState, type MouseEvent } from 'react'
import { useI18n } from '../../../../i18n'
import { Sheet } from '../../../../components/Sheet'
import { GOALS_EVENT, loadGoals, saveGoals, setDone, type Goal } from '../../../../daily/goals'
import { dayStr } from '../../../../daily/goal-reminders'
import { ymdIn, type PrayerOptions } from '../../../../daily/prayer'
import { reviewMoment } from '../../../../native/review'
import { isNative } from '../../../../native/platform'
import { suhoorText } from '../../../../native/suhoor'
import { useSuhoorPrefs } from '../../../../native/suhoor-state'
import { SuhoorControls, suhoorStateText } from '../../../../native/SuhoorSettings'
import { suhoorNeedText, useSuhoorWay } from '../../../../native/suhoor-way'
import { navigate, quranPath } from '../../../../quran/route'
import { watchInk } from '../../../ink-centre'
import { READING } from '../../../reading/strings'
import { setWard, useReading } from '../../../reading/store'
import { khatmaGoalId, ramadanSpan, type RamadanSpan } from '../../../ramadan/khatma'
import { useNotes } from '../../adhkar/Virtue'
import { fill, num, plural } from '../../format'
import { IcChevron } from '../../icons'
import { DhikrBody } from '../../mawaqif/Mawaqif'
import { situation, stepsOf } from '../../mawaqif/mawaqif-model'
import { lastServerHijri } from '../../store'
import { daysText } from '../days-text'
import { RAMADAN } from '../strings-ramadan'
import type { RamadanState } from '../ramadan-model'
import { KhatmaSheet } from './KhatmaSheet'
import { fastPassed, fastToday, iftarOpen, khatmaCard, khatmaOffered, type KhatmaCard, type Place } from './model'
import { RAMADAN_PARTS } from './strings'
import { hourText } from './text'
import './parts.css'

export type PartsInput = { state: RamadanState | null; place: Place | null; now: Date; offset: number; opts: PrayerOptions }

/** Everything the sections show now: both styles draw this. */
export function useRamadanParts({ state, place, now, offset, opts }: PartsInput) {
  const occasions = lastServerHijri().occasions
  const tz = place?.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone
  const today = dayStr(ymdIn(now, tz))
  const minute = Math.floor(now.getTime() / 60_000)
  const times = useMemo(() => fastToday(place, now, offset, opts, occasions), [place, minute, offset, opts]) // eslint-disable-line
  const [goals, setGoals] = useState<Goal[]>(loadGoals)
  useEffect(() => {
    const again = () => setGoals(loadGoals())
    window.addEventListener(GOALS_EVENT, again)
    return () => window.removeEventListener(GOALS_EVENT, again)
  }, [])
  const { ward } = useReading()
  // the plan's days are Ramadan's, by the date and the server's switch; offered while the page shows the month
  const span: RamadanSpan | null = useMemo(() => (state?.phase === 'ramadan' ? ramadanSpan(today, offset, occasions) : null), [state?.phase, today, offset]) // eslint-disable-line
  return { today, tz, times, iftar: iftarOpen(times, now), passed: fastPassed(times, now), span, goals, ward, khatma: khatmaCard(span, goals, ward) }
}

/** `skin`: whose frames and rows hold the sections, the daily screens' or the premium page's (its own classes, as its
 *  adhkar row had them); the sections, their order and their words are one. */
export function RamadanParts({ input, skin, toAdhkar }: { input: PartsInput; skin: 'daily' | 'premium'; toAdhkar: (e: MouseEvent) => void }) {
  const p = useRamadanParts(input)
  const card = skin === 'premium' ? 'tp-card tp-pad' : 'dt-card dt-pad'
  return (
    <>
      <IftarSection open={p.iftar} card={card} />
      <Rows skin={skin} toAdhkar={toAdhkar} />
      {p.span && khatmaOffered(p.span, p.khatma) && <KhatmaSection card={card} span={p.span} state={p.khatma} goals={p.goals} today={p.today} place={input.place} opts={input.opts} />}
    </>
  )
}

/** «عند الإفطار». Its own hour opens it; the person's tap stands until that hour comes or goes. */
function IftarSection({ open: due, card }: { open: boolean; card: string }) {
  const { lang } = useI18n()
  const notes = useNotes()
  // opened from the Maghrib adhan's notification (native/iftar-tap.ts): open, and brought to the top of the screen
  const [asked] = useState(() => new URLSearchParams(location.search).get('part') === 'iftar')
  const [picked, setPicked] = useState<boolean | null>(asked ? true : null)
  const was = useRef(due)
  useEffect(() => {
    if (was.current !== due) setPicked(null)
    was.current = due
  }, [due])
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (asked) box.current?.scrollIntoView({ block: 'start' })
  }, [asked])
  const sit = situation('iftar')
  const cur = sit && stepsOf(sit)[0]
  if (!sit || !cur) return null
  const open = picked ?? due
  return (
    <section ref={box} className={`${card} rp-iftar`} aria-labelledby="rp-iftar-h" data-testid="ramadan-iftar" data-open={open}>
      <h2 id="rp-iftar-h">
        <button type="button" className="rp-fold" aria-expanded={open} aria-controls="rp-iftar-body" onClick={() => setPicked(!open)}>
          <span>{RAMADAN_PARTS[lang].iftarTitle}</span>
          <IcChevron />
        </button>
      </h2>
      <div id="rp-iftar-body" hidden={!open}>
        {open && <DhikrBody sit={sit} cur={cur} last notes={notes} boxId="rp-iftar-words" boxClass="rp-words" />}
      </div>
    </section>
  )
}

function Rows({ skin, toAdhkar }: { skin: 'daily' | 'premium'; toAdhkar: (e: MouseEvent) => void }) {
  const { lang } = useI18n()
  const prefs = useSuhoorPrefs()
  // on, and nothing would come of it on this phone: the row says what to allow, not «before Fajr»
  const way = useSuhoorWay(isNative() && prefs.on)
  const [open, setOpen] = useState(false)
  const name = suhoorText(lang).name
  const premium = skin === 'premium'
  const row = premium ? 'tp-link dt-mawaqif' : 'dt-mawaqif'
  const text = (title: string, sub?: string) =>
    premium ? (
      <>
        <span className="tp-mark" aria-hidden="true" />
        <span className="tp-link-text">
          <span className="tp-row-title">{title}</span>
          {sub && <span className="tp-row-sub">{sub}</span>}
        </span>
        <IcChevron />
      </>
    ) : (
      <>
        <span className="dt-mawaqif-text">
          <b>{title}</b>
          {sub && <span>{sub}</span>}
        </span>
        <IcChevron />
      </>
    )
  const rows = (
    <>
      {isNative() && (
        <button type="button" className={`${row} rp-row`} onClick={() => setOpen(true)} aria-haspopup="dialog" data-testid="ramadan-suhoor" data-on={prefs.on}>
          {text(name, way?.as === 'none' && way.needs ? suhoorNeedText(way.needs, lang) : suhoorStateText(prefs, lang))}
        </button>
      )}
      <a className={row} href="/today/adhkar?part=fasting" onClick={toAdhkar} data-testid="ramadan-adhkar">
        {text(RAMADAN[lang].adhkar)}
      </a>
    </>
  )
  return (
    <>
      {premium ? <section className="tp-card tp-list">{rows}</section> : rows}
      {isNative() && (
        <Sheet open={open} onClose={() => setOpen(false)} title={name}>
          {open && <SuhoorControls lang={lang} />}
        </Sheet>
      )}
    </>
  )
}

function KhatmaSection({ card, span, state, goals, today, place, opts }: { card: string; span: RamadanSpan; state: KhatmaCard; goals: Goal[]; today: string; place: Place | null; opts: PrayerOptions }) {
  const { lang } = useI18n()
  const P = RAMADAN_PARTS[lang]
  const r = READING[lang]
  const [sheet, setSheet] = useState(false)
  const { ward } = useReading()
  const box = useRef<HTMLElement>(null)
  useEffect(() => (box.current ? watchInk(box.current, { '.dt-btn:not(.rp-start)': 'both' }) : undefined), [])
  // «ابدأ الخطة» takes away the button that opened the sheet: a screen reader goes on from the section's name
  const head = useRef<HTMLHeadingElement>(null)
  const [from, setFrom] = useState(state.kind)
  useEffect(() => {
    if (!sheet && from === 'none' && state.kind !== 'none') head.current?.focus({ preventScroll: true })
  }, [sheet]) // eslint-disable-line
  const openSheet = () => {
    setFrom(state.kind)
    setSheet(true)
  }
  // The portion read: «وردي» moves on, and the plan's goal is done for today, so it does not ring tonight.
  const done = () => {
    setWard({ done: ward.done + 1 })
    saveGoals(loadGoals().map((g) => (g.id === khatmaGoalId(span.year) ? setDone(g, today, true) : g)))
    window.dispatchEvent(new Event(GOALS_EVENT))
    reviewMoment('ward')
    if (isNative()) void import('../../../../native/device').then((d) => d.rescheduleAlerts(lang)).catch(() => undefined)
  }
  return (
    <section ref={box} className={`${card} rp-khatma`} aria-labelledby="rp-khatma-h" data-testid="ramadan-khatma" data-kind={state.kind}>
      <h2 id="rp-khatma-h" ref={head} tabIndex={-1}>
        {P.khatmaTitle}
      </h2>
      {state.kind === 'none' ? (
        <>
          <p className="dt-body">{P.khatmaIntro}</p>
          <button type="button" className="dt-btn dt-btn-primary rp-open" onClick={openSheet} data-testid="khatma-open">
            {P.start}
          </button>
        </>
      ) : (
        <>
          <p className="rp-plan">{plural(P.planLine, state.count, lang, { d: daysText(state.every, lang) })}</p>
          <p className="dt-note">
            {plural(P.pagesDay, state.pages, lang)}
            {state.remind && (
              <>
                <br />
                {fill(P.remindLine, { time: state.remind.map((x) => hourText(x, lang)).join(' · ') })}
              </>
            )}
          </p>
          <div className="rd-progress" role="progressbar" aria-valuemin={0} aria-valuemax={state.total} aria-valuenow={state.done} aria-label={fill(r.wardProgress, { n: num(state.done, lang), total: num(state.total, lang) })}>
            {Array.from({ length: state.total }, (_, i) => (
              <span key={i} className={i < state.done ? 'is-done' : ''} />
            ))}
          </div>
          {state.portion ? (
            <>
              <p className="dt-body" data-testid="khatma-portion">
                {fill(P.portion, { a: num(state.portion.first, lang), b: num(state.portion.last, lang) })}
              </p>
              <div className="dt-btn-row rp-btns">
                <button type="button" className="dt-btn dt-btn-primary" onClick={() => state.portion && navigate(quranPath(state.portion.from[0], state.portion.from[1]))} data-testid="khatma-read">
                  {P.read}
                </button>
                <button type="button" className="dt-btn" onClick={openSheet} data-testid="khatma-edit">
                  {P.edit}
                </button>
              </div>
              <button type="button" className="text-link rp-done" onClick={done} data-testid="khatma-done">
                {r.wardDone}
              </button>
            </>
          ) : (
            <>
              <p className="dt-body">{r.khatmaComplete}</p>
              <div className="dt-btn-row rp-btns">
                <button type="button" className="dt-btn dt-btn-primary" onClick={() => setWard({ done: 0 })} data-testid="khatma-again">
                  {r.khatmaAgain}
                </button>
                <button type="button" className="dt-btn" onClick={openSheet} data-testid="khatma-edit">
                  {P.edit}
                </button>
              </div>
            </>
          )}
        </>
      )}
      <Sheet open={sheet} onClose={() => setSheet(false)} title={P.khatmaTitle}>
        {sheet && <KhatmaSheet span={span} state={state} goals={goals} today={today} place={place} opts={opts} onDone={() => setSheet(false)} />}
      </Sheet>
    </section>
  )
}
