// «مناسباتي» and «صيامي» in the premium calendar (B16, relay/w1/topics/calendar-premium.md add-on 19:10 §3–6):
//   - the day sheet's part: the end of the suhoor (Fajr) and the iftar (Maghrib) of that day in the person's place, from
//     the prayer engine and their own method (daily/prayer.ts dayTimes, as the Ramadan card); «نويتُ صيامه» on a day
//     ahead that the calendar does not mark «لا يُصام», and at the end of Sha'ban under the card's own word of who fasts it
//     (its evening reminder and its suhoor alarm, suhoor.ts days), or «صمتُ هذا اليوم» on today and the days past; «قضيتُ فيه يومًا من رمضان» while some are owed; the person's occasions
//     of the day and «مناسبة في هذا اليوم»;
//   - the occasion sheet (new or edited: the name, the day with its Hijri and Gregorian dates, once, every month or every
//     year on either calendar, the reminder and its time, delete) and the list of the person's occasions;
//   - «صيامي»: the days fasted this month, and «قضاء رمضان» (the number owed as the person sets it, the days made up).
// No ruling and no fatwa in any of it: the numbers are the person's own. All of it stays on the phone (my-calendar.ts).
import { useId, useState } from 'react'
import { LANGS, useI18n } from '../../../i18n'
import type { Lang } from '../../../../../shared/api'
import { hijriParts } from '../../../daily/hijri'
import { savedPlace } from '../../../daily/location'
import { dayTimes } from '../../../daily/prayer'
import { dayKey, nextOccurrence, toggleDay, ymdOfDate, type EventBasis, type EventRemind, type EventRepeat, type MyEvent, type MyEvents, type MyFasts } from '../../../native/my-calendar'
import { MY_CALENDAR_TEXT } from '../../../native/my-calendar-strings'
import type { DayWord, Eids } from '../../../occasions/eid-rule'
import { adjustOwed, madeUp, qadaLeft } from '../../wird/model'
import { qadaStore, todayStore } from '../../wird/stores'
import { statusOf } from '../../daily/fasting-line'
import type { FastDay } from '../../daily/fasting-model'
import { gregorianText, hijriWritten, num, timeOf } from '../../daily/format'
import { IcChevron, IcPlus } from '../../daily/icons'
import { loadPrayerPrefs, prayerOptions } from '../../daily/store'
import { CpSheet, CpSheetHead } from './DaySheet'
import { MoonDisc } from './MoonDisc'
import { countSepOf } from '../../../i18n/digits'

const DAY = 86_400_000
const civilOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)

/** The end of the suhoor and the iftar of a day in the saved place, or null without a place. */
export function suhoorIftar(date: Date, lang: Lang, ramadan: boolean): { suhoor: string; iftar: string } | null {
  const place = savedPlace()
  if (!place) return null
  const t = dayTimes(place, ymdOfDate(date), { ...prayerOptions(loadPrayerPrefs(place)), ...(ramadan ? { ramadan: true } : {}) })
  if (!Number.isFinite(t.fajr.getTime()) || !Number.isFinite(t.maghrib.getTime())) return null
  return { suhoor: timeOf(t.fajr, lang, place.timeZone), iftar: timeOf(t.maghrib, lang, place.timeZone) }
}

/** A day of Ramadan by the person's calendar, or by the Kingdom's where its announcements are theirs (as the suhoor's alarm has it,
 *  native/suhoor.ts ramadanFast). */
export const ramadanOn = (date: Date, offset: number, eids: Eids) => [offset, eids.kingdom ?? offset].some((o) => hijriParts(date, o)?.month === 9)
/** The day's card says above the switch who fasts it (DaySheet.tsx): the day or two before Ramadan, «لا يُصام إلا لعادة أو قضاء أو
 *  نذر»; the thirtieth of Sha'ban with no word yet of the month, that the announcement decides. */
const saysWho = (fast: FastDay | null) => !!fast && (statusOf(fast) === 'notHabit' || (!fast.kind && fast.sighting && fast.reasons.includes('doubt')))
/** Whether «نويتُ صيامه» is offered: a day from tomorrow on (today's suhoor has passed by the time it is read), never in
 *  Ramadan (its fast is the obligation), never one that may be an Eid or of Tashreeq while nobody has said (`word`: the day's by
 *  occasions/eid-rule.ts), and never a day the calendar marks «لا يُصام», but for the end of Sha'ban, fasted for a habit, a fast made up or
 *  a vow (HadeethEnc 4508; the coordinator, 25 December), where the card says so (`saysWho`). */
export const canIntend = (date: Date, today: Date, fast: FastDay | null, inRamadan: boolean, word?: DayWord | null) =>
  civilOf(date).getTime() > civilOf(today).getTime() && !inRamadan && (saysWho(fast) || (fast?.kind !== 'not' && !word?.noFast && !word?.unsure))
/** «صمتُ هذا اليوم» on today and the days past, never a day «لا يُصام». */
export const canMarkFasted = (date: Date, today: Date, fast: FastDay | null) => civilOf(date).getTime() <= civilOf(today).getTime() && fast?.kind !== 'not'

export function DayExtras({
  date,
  today,
  fast,
  word,
  inRamadan,
  intended,
  fasts,
  dayEvents,
  onIntend,
  onFasts,
  onNewEvent,
  onEditEvent,
}: {
  date: Date
  today: Date
  fast: FastDay | null
  /** What the rule on the Eids says of the day (occasions/eid-rule.ts). */
  word: DayWord | null
  inRamadan: boolean
  intended: boolean
  fasts: MyFasts
  dayEvents: MyEvent[]
  onIntend: (on: boolean) => void
  onFasts: (next: MyFasts) => void
  onNewEvent: () => void
  onEditEvent: (e: MyEvent) => void
}) {
  const { lang } = useI18n()
  const t = MY_CALENDAR_TEXT[lang]
  const times = suhoorIftar(date, lang, inRamadan)
  const key = dayKey(ymdOfDate(date))
  // «قضاء رمضان» has one count, «أهدافي»'s (wird/stores.ts): a day marked here is one made up there, and today marked
  // there («صمت قضاءً اليوم») reads as marked here
  const qada = qadaStore.use()
  const day = todayStore.use()
  const isToday = key === dayKey(ymdOfDate(today))
  const made = isToday ? day.made === key : fasts.made.includes(key)
  const flipMade = () => {
    onFasts({ ...fasts, made: made ? fasts.made.filter((x) => x !== key) : [...new Set([...fasts.made, key])].sort() })
    qadaStore.set(madeUp(qada, made))
    if (isToday) {
      const { made: _, ...rest } = day
      todayStore.set(made ? rest : { ...day, made: key })
    }
  }
  const sw = (id: string, label: string, on: boolean, flip: () => void) => (
    <div className="row cp-switch-row">
      <span className="row-label" id={id}>
        {label}
      </span>
      <span className="switch-wrap">
        <button type="button" role="switch" className="switch" aria-checked={on} aria-labelledby={id} data-testid={id} onClick={flip} />
      </span>
    </div>
  )
  return (
    <div className="cp-mine" data-testid="cp-day-mine">
      {times && (
        <div className={LANGS.find((l) => l.code === lang)?.dir === 'ltr' ? 'cp-times is-ltr' : 'cp-times'} data-testid="cp-times">
          <span>
            <span className="cp-times-k">{t.suhoorEnds}</span>
            <span className="cp-times-v">{times.suhoor}</span>
          </span>
          <span>
            <span className="cp-times-k">{t.iftar}</span>
            <span className="cp-times-v">{times.iftar}</span>
          </span>
        </div>
      )}
      {canIntend(date, today, fast, inRamadan, word) && sw('cp-intend', t.intend, intended, () => onIntend(!intended))}
      {canMarkFasted(date, today, fast) && sw('cp-fasted', t.fasted, fasts.fasted.includes(key), () => onFasts({ ...fasts, fasted: toggleDay(fasts.fasted, key) }))}
      {canMarkFasted(date, today, fast) && (qadaLeft(qada) > 0 || made) && sw('cp-made', t.madeUp, made, flipMade)}
      {dayEvents.map((e) => (
        <button type="button" key={e.id} className="cp-tile cp-mine-event" data-testid={`cp-my-${e.id}`} onClick={() => onEditEvent(e)}>
          <span className="cp-diamond" aria-hidden="true" />
          <span className="cp-tile-text">
            <span className="cp-tile-k">{e.name}</span>
          </span>
          <IcChevron />
        </button>
      ))}
      <button type="button" className="cp-cta cp-cta-soft" data-testid="cp-add-event" onClick={onNewEvent}>
        <IcPlus />
        <span>{t.addEvent}</span>
      </button>
    </div>
  )
}

type Draft = { name: string; date: Date; basis: EventBasis; repeat: EventRepeat; remind: EventRemind; time: string }
const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
/** The civil date an occasion was set on: its own day read back from its calendar (the first match from a year before). */
function dateOfEvent(e: MyEvent, offset: number): Date {
  if (e.basis === 'gregorian') return new Date(e.y, e.m - 1, e.d, 12)
  // days from the Hijri epoch (16 July 622) by the mean year and month, then the exact day within ±40
  const approx = new Date(Date.UTC(622, 6, 16) + Math.round((e.y - 1) * 354.367 + (e.m - 1) * 29.53 + e.d) * DAY)
  for (let k = -40; k <= 40; k++) {
    const d = new Date(approx.getFullYear(), approx.getMonth(), approx.getDate() + k, 12)
    const h = hijriParts(d, offset)
    if (h && h.year === e.y && h.month === e.m && h.day === Math.min(e.d, 30)) return d
  }
  return approx
}

export function EventSheet({ event, date, offset, native, onSave, onDelete, onClose }: { event: MyEvent | null; date: Date; offset: number; native: boolean; onSave: (e: Omit<MyEvent, 'id' | 'n'>, id: string | null) => void; onDelete: (id: string) => void; onClose: () => void }) {
  const { lang } = useI18n()
  const t = MY_CALENDAR_TEXT[lang]
  const titleId = useId()
  const [d, setD] = useState<Draft>(() => ({
    name: event?.name ?? '',
    date: event ? dateOfEvent(event, offset) : civilOf(date),
    basis: event?.basis ?? 'hijri',
    repeat: event?.repeat ?? 'yearly',
    remind: event?.remind ?? 'none',
    time: event?.time ?? '09:00',
  }))
  const h = hijriParts(d.date, offset)
  const save = () => {
    const name = d.name.trim()
    if (!name || !h) return
    const parts = d.basis === 'hijri' ? { y: h.year, m: h.month, d: h.day } : { y: d.date.getFullYear(), m: d.date.getMonth() + 1, d: d.date.getDate() }
    onSave({ name, basis: d.basis, ...parts, repeat: d.repeat, remind: d.remind, time: d.time }, event?.id ?? null)
  }
  const seg = <T extends string>(label: string, value: T, options: [T, string][], set: (v: T) => void, testId: string) => (
    <div className="cp-field">
      <span className="cp-field-k" id={`${titleId}-${testId}`}>
        {label}
      </span>
      <div className="segmented" role="radiogroup" aria-labelledby={`${titleId}-${testId}`} data-testid={testId}>
        {options.map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => set(v)}>
            {l}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <CpSheet labelledBy={titleId} testId="cp-event-sheet" onClose={onClose} head={<CpSheetHead id={titleId} medal={<span className="cp-diamond cp-diamond-big" />} title={event ? t.editEvent : t.newEvent} onClose={onClose} closeId="cp-event-close" />}>
      <div className="cp-form">
        <label className="cp-field">
          <span className="cp-field-k">{t.name}</span>
          <input className="cp-input" data-testid="cp-event-name" value={d.name} maxLength={60} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </label>
        <label className="cp-field">
          <span className="cp-field-k">{t.day}</span>
          <input
            className="cp-input"
            type="date"
            data-testid="cp-event-date"
            value={isoOf(d.date)}
            onChange={(e) => {
              const [y, m, dd] = e.target.value.split('-').map(Number)
              if (y && m && dd) setD({ ...d, date: new Date(y, m - 1, dd, 12) })
            }}
          />
          <span className="cp-field-v" data-testid="cp-event-both">
            {hijriWritten(d.date, lang, { day: 'numeric', month: 'long', year: 'numeric' }, undefined, offset) ?? ''}
            {countSepOf(lang)}
            {gregorianText(d.date, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        </label>
        {seg(t.repeat, d.repeat, [['once', t.once], ['monthly', t.monthly], ['yearly', t.yearly]], (repeat) => setD({ ...d, repeat }), 'cp-event-repeat')}
        {d.repeat !== 'once' && seg('', d.basis, [['hijri', t.hijri], ['gregorian', t.gregorian]], (basis) => setD({ ...d, basis }), 'cp-event-basis')}
        {native && seg(t.remind, d.remind, [['none', t.remindNone], ['day', t.onDay], ['dayBefore', t.dayBefore], ['weekBefore', t.weekBefore]], (remind) => setD({ ...d, remind }), 'cp-event-remind')}
        {native && d.remind !== 'none' && (
          <label className="cp-field">
            <span className="cp-field-k">{t.time}</span>
            <input className="cp-input" type="time" data-testid="cp-event-time" value={d.time} onChange={(e) => /^\d\d:\d\d$/.test(e.target.value) && setD({ ...d, time: e.target.value })} />
          </label>
        )}
        <p className="cp-note cp-privacy" data-testid="cp-event-privacy">
          {t.privacy}
        </p>
        <button type="button" className="cp-cta" data-testid="cp-event-save" disabled={!d.name.trim()} onClick={save}>
          <span>{t.save}</span>
        </button>
        {event && (
          <button type="button" className="cp-btn cp-btn-danger" data-testid="cp-event-delete" onClick={() => onDelete(event.id)}>
            <span>{t.del}</span>
          </button>
        )}
      </div>
    </CpSheet>
  )
}

/** «مناسباتي»: each occasion with its next day, a tap to edit it, and a new one. */
export function MyEventsSheet({ events, today, offset, onNew, onEdit, onClose }: { events: MyEvents; today: Date; offset: number; onNew: () => void; onEdit: (e: MyEvent) => void; onClose: () => void }) {
  const { lang } = useI18n()
  const t = MY_CALENDAR_TEXT[lang]
  const titleId = useId()
  const from = ymdOfDate(today)
  const rows = events.list.map((e) => ({ e, next: nextOccurrence(e, from, offset) })).sort((a, b) => (a.next?.days ?? 1e9) - (b.next?.days ?? 1e9))
  return (
    <CpSheet labelledBy={titleId} testId="cp-events-sheet" onClose={onClose} head={<CpSheetHead id={titleId} medal={<MoonDisc date={today} r={15} />} title={t.myEvents} onClose={onClose} closeId="cp-events-close" />}>
      <div className="cp-form">
        {!rows.length && <p className="cp-note">{t.tileEventsNone}</p>}
        {rows.map(({ e, next }) => (
          <button type="button" key={e.id} className="cp-tile" data-testid={`cp-ev-${e.id}`} onClick={() => onEdit(e)}>
            <span className="cp-diamond" aria-hidden="true" />
            <span className="cp-tile-text">
              <span className="cp-tile-k">{e.name}</span>
              {next && <span className="cp-tile-v">{gregorianText(new Date(next.day.y, next.day.m - 1, next.day.d, 12), lang, { weekday: 'long', day: 'numeric', month: 'long' })}</span>}
            </span>
            <IcChevron />
          </button>
        ))}
        <button type="button" className="cp-cta" data-testid="cp-events-new" onClick={onNew}>
          <IcPlus />
          <span>{t.newEvent}</span>
        </button>
        <p className="cp-note cp-privacy">{t.privacy}</p>
      </div>
    </CpSheet>
  )
}

/** «صيامي»: the days fasted this month, and «قضاء رمضان», its count «أهدافي»'s own (wird/stores.ts qadaStore): two counts
 *  of the same fasts said 6 there and 0 here (review, 27 December). */
export function FastsSheet({ fasts, monthKeys, today, onClose }: { fasts: MyFasts; monthKeys: string[]; today: Date; onClose: () => void }) {
  const { lang } = useI18n()
  const t = MY_CALENDAR_TEXT[lang]
  const titleId = useId()
  const count = monthKeys.filter((k) => fasts.fasted.includes(k) || fasts.made.includes(k)).length
  const qada = qadaStore.use()
  return (
    <CpSheet labelledBy={titleId} testId="cp-fasts-sheet" onClose={onClose} head={<CpSheetHead id={titleId} medal={<MoonDisc date={today} r={15} />} title={t.tileFasts} sub={t.monthCount.replace('{n}', num(count, lang))} onClose={onClose} closeId="cp-fasts-close" />}>
      <div className="cp-form">
        <section className="cp-qada" data-testid="cp-qada">
          <h3 className="cp-qada-title">{t.qadaTitle}</h3>
          <div className="cp-qada-row">
            <span className="cp-field-k">{t.qadaOwed}</span>
            <button type="button" className="cp-nav cp-step" aria-label={t.less} data-testid="cp-qada-less" disabled={qadaLeft(qada) === 0} onClick={() => qadaStore.set(adjustOwed(qada, -1))}>
              −
            </button>
            <span className="cp-qada-n" data-testid="cp-qada-owed">
              {num(qada.owed, lang)}
            </span>
            <button type="button" className="cp-nav cp-step" aria-label={t.more} data-testid="cp-qada-more" disabled={qada.owed >= 9999} onClick={() => qadaStore.set({ ...adjustOwed(qada, 1), shown: true })}>
              +
            </button>
          </div>
          <p className="cp-qada-made" data-testid="cp-qada-made">
            {t.qadaMade}: {num(qada.made, lang)} / {num(qada.owed, lang)}
          </p>
          <p className="cp-note">{t.qadaHint}</p>
        </section>
      </div>
    </CpSheet>
  )
}

/** The three tiles under the grid: «ذكّرني بالصيام» is FastRemindSheet.tsx's; these two are «مناسبة» and «صيامي». */
export function MineTiles({ events, fastedThisMonth, onEvents, onFasts }: { events: MyEvents; fastedThisMonth: number; onEvents: () => void; onFasts: () => void }) {
  const { lang } = useI18n()
  const t = MY_CALENDAR_TEXT[lang]
  return (
    <>
      <button type="button" className="cp-tile" data-testid="cp-tile-events" onClick={onEvents}>
        <span className="cp-diamond" aria-hidden="true" />
        <span className="cp-tile-text">
          <span className="cp-tile-k">{t.myEvents}</span>
          <span className="cp-tile-v">{events.list.length ? events.list.map((e) => e.name).join('، ') : t.tileEventsNone}</span>
        </span>
        <IcChevron />
      </button>
      <button type="button" className="cp-tile" data-testid="cp-tile-fasts" onClick={onFasts}>
        <span className="cp-gold-mark" aria-hidden="true" />
        <span className="cp-tile-text">
          <span className="cp-tile-k">{t.tileFasts}</span>
          <span className="cp-tile-v" data-testid="cp-fasted-count">
            {t.monthCount.replace('{n}', num(fastedThisMonth, lang))}
          </span>
        </span>
        <IcChevron />
      </button>
    </>
  )
}

