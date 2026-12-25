// Gentle calendar reminders (add-on 0072-add160 §ب10): the evening before a season of the Hijri calendar whose merit the
// app shows from its own copy of HadeethEnc, one calm line in the reader's language naming it, at a fixed hour of the
// place. Opt-in: one switch in «التنبيهات», off by default, and under it one switch for each season (all on once the
// switch is). The page a reminder opens (/today/reminder/<id>, v2/daily/reminders/OccasionPage.tsx) shows each hadith
// whole from D1 by its id, with its grade and takhrij as written and its translation from HadeethEnc in the reader's
// language (CLAUDE.md §3.10, §4).
//
// The rule for a season (the order of add-on 0072-add160 §ب10): a hadith agreed upon, or narrated by al-Bukhari or
// Muslim, graded «صحيح» in our copy (data/processed/hadith.jsonl), named here by its id; none, no season. The ids are the
// calendar's own (data/calendar-events.json) and the fasting calendar's (data/fasting-days.json), so the reminder shows
// what the calendar already shows for that day. Checked by worker/test/occasions-b10.test.ts.
// Not here: the white days and Monday and Thursday, which have their own reminders (reminders.ts, add-on 0072-add30 §5),
// so no evening gets the same reminder twice.
//
// The dates are the calendar's: Umm al-Qura after the user's and the server's offset (hijri.ts totalOffset), the Hijri
// date of the civil day after the evening; near an Eid the server announced they are counted from it (occasions/
// eid-rule.ts), and with nothing announced the six of Shawwal wait a day more, so no evening calls to a fast on an Eid.
// Pure, no Capacitor (bells.ts plans them with the other alerts).
import type { Ymd } from '../daily/prayer'
import { dayWord, NO_EIDS, type Eids } from '../occasions/eid-rule'
import { addDays } from './add-days'

export type OccasionId = 'ramadan' | 'lastTen' | 'shawwal' | 'dhulHijjah' | 'arafah' | 'tasua' | 'ashura'

export type Occasion = {
  id: OccasionId
  /** The Hijri day the season begins (its first day; for the last ten, the 21st, whose night begins the evening before). */
  starts: { month: number; day: number }
  /** «غدًا …» the evening before, or «الليلة …» for a season that begins with its night (the last ten). */
  when: 'tomorrow' | 'tonight'
  /** The hadiths of its merit, by HadeethEnc id, in the order shown. */
  hadiths: { id: string; source: 'agreed' | 'bukhari' | 'muslim' }[]
  /** Its day in data/calendar-events.json (its name in TODAY.events). */
  calendar: 'ramadan' | 'last_ten' | 'six_shawwal' | 'dhul_hijjah_ten' | 'arafah' | 'tasua' | 'ashura'
  /** Its reason in data/fasting-days.json, whose verbatim quote is marked in the hadith where the ids are the same. */
  fast?: 'six_shawwal' | 'dhul_hijjah_ten' | 'arafah' | 'tasua' | 'ashura'
}

/** The seasons, in the order of the Hijri year from Ramadan. */
export const OCCASIONS: readonly Occasion[] = [
  // «من صام رمضان إيمانًا واحتسابًا غفر له ما تقدم من ذنبه» (متفق عليه)
  { id: 'ramadan', starts: { month: 9, day: 1 }, when: 'tomorrow', hadiths: [{ id: '4196', source: 'agreed' }], calendar: 'ramadan' },
  // «كان رسول الله ﷺ يجتهد في العشر الأواخر ما لا يجتهد في غيره» (مسلم)، و«تحرّوا ليلة القدر في الوتر من العشر الأواخر» (متفق عليه)
  {
    id: 'lastTen',
    starts: { month: 9, day: 21 },
    when: 'tonight',
    hadiths: [
      { id: '4540', source: 'agreed' },
      { id: '3755', source: 'muslim' },
    ],
    calendar: 'last_ten',
  },
  // «من صام رمضان ثم أتبعه ستًّا من شوال كان كصيام الدهر» (مسلم): from the 2nd, the Eid not fasted (by the calendar
  // alone from the 3rd: occasionOnEvening)
  { id: 'shawwal', starts: { month: 10, day: 2 }, when: 'tomorrow', hadiths: [{ id: '65523', source: 'muslim' }], calendar: 'six_shawwal', fast: 'six_shawwal' },
  // «ما من أيام العمل الصالح فيها أحب إلى الله من هذه الأيام» (البخاري وأبو داود)
  { id: 'dhulHijjah', starts: { month: 12, day: 1 }, when: 'tomorrow', hadiths: [{ id: '6255', source: 'bukhari' }], calendar: 'dhul_hijjah_ten', fast: 'dhul_hijjah_ten' },
  // «صيام يوم عرفة، أحتسب على الله أن يكفر السنة التي قبله، والسنة التي بعده» (مسلم)
  { id: 'arafah', starts: { month: 12, day: 9 }, when: 'tomorrow', hadiths: [{ id: '65874', source: 'muslim' }], calendar: 'arafah', fast: 'arafah' },
  // «لئن بقيت إلى قابل لأصومن التاسع» (مسلم)
  { id: 'tasua', starts: { month: 1, day: 9 }, when: 'tomorrow', hadiths: [{ id: '6217', source: 'muslim' }], calendar: 'tasua', fast: 'tasua' },
  // «صام يوم عاشوراء وأمر بصيامه» (متفق عليه)، و«صيام يوم عاشوراء، أحتسب على الله أن يكفر السنة التي قبله» (مسلم)
  {
    id: 'ashura',
    starts: { month: 1, day: 10 },
    when: 'tomorrow',
    hadiths: [
      { id: '10121', source: 'agreed' },
      { id: '65874', source: 'muslim' },
    ],
    calendar: 'ashura',
    fast: 'ashura',
  },
]
/** The two Eids' pages (the council's seventh decision, 24 December): his guidance ﷺ on the day, from the two Sahihs alone, by
 *  HadeethEnc id: no season of the reminders, so nothing of them is planned nor offered in the settings; the home's line opens
 *  them on an Eid announced (occasions-art/OccasionHead.tsx). */
export type EidPage = 'eidFitr' | 'eidAdha'
export const EID_PAGES: Readonly<Record<EidPage, { calendar: 'eid_fitr' | 'eid_adha'; hadiths: Occasion['hadiths'] }>> = {
  // «لا يغدو يوم الفطر حتى يأكل تمرات» (البخاري)، و«فرض رسول الله ﷺ زكاة الفطر» (متفق عليه)
  eidFitr: {
    calendar: 'eid_fitr',
    hadiths: [
      { id: '65481', source: 'bukhari' },
      { id: '4520', source: 'agreed' },
    ],
  },
  // «من صلى صلاتنا ونسك نسكنا فقد أصاب النسك» (متفق عليه)، و«أيام التشريق أيام أكل وشرب» (مسلم)
  eidAdha: {
    calendar: 'eid_adha',
    hadiths: [
      { id: '5401', source: 'agreed' },
      { id: '65519', source: 'muslim' },
    ],
  },
}
export const isEidPage = (k: unknown): k is EidPage => k === 'eidFitr' || k === 'eidAdha'

export const OCCASION_IDS: readonly OccasionId[] = OCCASIONS.map((o) => o.id)
export const isOccasionId = (k: unknown): k is OccasionId => (OCCASION_IDS as readonly unknown[]).includes(k)
export const occasionOf = (id: OccasionId) => OCCASIONS.find((o) => o.id === id)!

/** The choice, on the device only: the one switch (off by default) and the seasons turned off under it (none). */
export type OccasionPrefs = { on: boolean; off: OccasionId[] }
export const OCCASION_DEFAULTS: OccasionPrefs = { on: false, off: [] }
export function readOccasions(v: Partial<OccasionPrefs> | null | undefined): OccasionPrefs {
  const o = v ?? {}
  return { on: o.on === true, off: Array.isArray(o.off) ? OCCASION_IDS.filter((id) => (o.off as unknown[]).includes(id)) : [] }
}
export const occasionOn = (p: OccasionPrefs | undefined, id: OccasionId) => !!p?.on && !p.off.includes(id)
export const anyOccasionOn = (p: OccasionPrefs | undefined) => !!p?.on && OCCASION_IDS.some((id) => !p.off.includes(id))

/** The fixed calm hour of the evening before, in the place's time zone. */
export const OCCASION_HOUR = 20

/** The instant of `hour`:00 on a civil day in a time zone (two passes, so a daylight-saving change that day is met). */
export function atHourIn(d: Ymd, hour: number, timeZone: string): number {
  const wall = Date.UTC(d.y, d.m - 1, d.d, hour)
  const fmt = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
  const offset = (t: number) => {
    const p = Object.fromEntries(fmt.formatToParts(new Date(t)).map((x) => [x.type, x.value]))
    return Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute), Number(p.second)) - t
  }
  const first = wall - offset(wall)
  return wall - offset(first)
}

/** The season whose reminder falls on the evening of civil day `day`: the one that begins the day after. None where the
 *  engine has no Umm al-Qura (no reminder then, rather than a guessed date). `eids`: what is known of the two Eids. */
export function occasionOnEvening(day: Ymd, offset: number, eids: Eids = NO_EIDS): Occasion | null {
  const w = dayWord(addDays(day, 1), offset, eids, day)
  if (!w) return null
  // two of the seasons are a call to fast that day (the six of Shawwal, Arafah): never on a day an Eid may fall on
  return (
    OCCASIONS.find((o) => {
      if (o.starts.month !== w.h.month) return false
      if (o.id === 'shawwal') return !w.noFast && w.h.day === (w.announced ? 2 : 3)
      return o.starts.day === w.h.day && !(o.id === 'arafah' && (w.noFast || w.unsure))
    }) ?? null
  )
}

/** The page a reminder opens. */
export const occasionPath = (id: OccasionId) => `/today/reminder/${id}`

/** The hadiths the pages read by id: they go into the app's offline copy (web/scripts/native-offline-gen.ts). */
export const occasionHadithIds = () => [...new Set([...OCCASIONS, ...Object.values(EID_PAGES)].flatMap((o) => o.hadiths.map((h) => h.id)))]

export type OccasionAlert = { kind: 'occasion'; at: number; title: string; body: string; url: string }

/** The reminder of one civil day of the place, if its evening is the eve of a season that is on. `name` and `line` are
 *  the season's name and the reader's line (occasion-strings.ts). */
export function occasionOfDay(
  day: Ymd,
  timeZone: string,
  p: OccasionPrefs | undefined,
  offset: number,
  text: (o: Occasion) => { name: string; line: string },
  eids: Eids = NO_EIDS,
): OccasionAlert | null {
  if (!anyOccasionOn(p)) return null
  const o = occasionOnEvening(day, offset, eids)
  if (!o || !occasionOn(p, o.id)) return null
  const at = atHourIn(day, OCCASION_HOUR, timeZone)
  if (!Number.isFinite(at)) return null
  const t = text(o)
  return { kind: 'occasion', at, title: t.name, body: t.line, url: occasionPath(o.id) }
}
