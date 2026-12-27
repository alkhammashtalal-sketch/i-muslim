// «المناسبات» (Talal 21 Dec 08:01 and 08:03, relay/w1/QUEUE.md «08:10ب»; the evidence of each occasion in
// relay/w1/topics/occasions.md): the app is ordinary all year and turns by itself when a valid Sunni occasion begins
// (identity, content, features), then turns back. This is the one engine, pure: no clock, no storage, no React. The
// device part (occasions/occasion-store.ts) reads the server's announcement and applies what this file decides.
//
// The rules:
//   - The registry is the table in occasions.md §3, nothing else. Two kinds only: «eid» (Eid al-Fitr and Eid al-Adha,
//     a celebration identity) and «worship-season» (content and reminders, no decoration).
//   - The forbidden (occasions.md §4: the Mawlid, al-Isra' wal-Mi'raj, mid-Sha'ban, the Hijri new year) never turn the
//     app: `register` refuses them, and a test sweeps the whole Hijri year (worker/test/occasions-148.test.ts).
//   - The month's start is the server's announcement: the Umm al-Qura date after the server's offset
//     (/api/config/hijri, set after the Supreme Court's announcement) and the person's, as the calendar takes it; never a
//     fixed Gregorian date.
//   - Each occasion has a kill switch in the same server file (`occasions`): `{ "ramadan": { "on": false } }` turns it
//     off. A missing or unreadable file is the safe default below (DEFAULT_ON). The server can only turn off: an
//     occasion this build has not built stays off whatever the file says.
//   - The two Eids are never computed (the review of 24 December: a phone without the server's file called a day Eid by
//     the calendar, and a personal +1 called the 29th of Ramadan Eid; either may be a day of fasting). They show by the
//     server's word alone (eidNow): `{ "eidFitr": { "on": true, "date": "2027-03-09", "zones": ["Asia/Riyadh"] } }`, on
//     that civil day, in those time zones (the Kingdom's alone when none is named: its announcement binds no other
//     country, which may be fasting), from the day's Fajr to its Maghrib at the person's place. No Hijri date, no offset,
//     neither the person's nor the server's; no file, a file with no date, or anything unsure: no Eid. The file kept on
//     the phone is safe, being dated.
//   - An Eid announced moves everything beside it (the second review of 24 December): the days near it are counted from it
//     and from no calendar (announcedHijri), so on its day there is no Ramadan, no last ten and no Arafah, whatever the
//     offsets say. What the app may say of an Eid in words, on a day, is occasions/eid-rule.ts's, everywhere.
//   - The hour of the day a switch happens is a value per occasion (`switchAt`), from the server too.
//     ينتظر المراجع الشرعي: occasions.md §5 question 1 (Maghrib, midnight or Fajr; and Eid's identity on its eve or its
//     morning). Until his answer: Maghrib for an occasion that begins with a night (Ramadan, the last ten), Fajr for
//     the others.
//   - On the night after a month's twenty-ninth nobody knows whether the month goes on until it is announced: no reckoning
//     brings Ramadan in on it or takes it out (`doubtfulEve`); the look stays as it was until the word, or that day's Fajr.
//   - A switch never interrupts a reading or a prayer: occasion-store.ts applies a new state only at a launch, or at a
//     return or a screen change outside the prayers' quiet windows, the rule «يتوفر إصدار جديد» keeps
//     (native/update-rules.ts: `atRest` and `quietWindows`).
import { hijriParts } from '../daily/hijri'
import { ymdIn, type Ymd } from '../daily/prayer'
import { addDays } from '../native/add-days'
import { inQuiet } from '../native/update-rules'
import { monthNumber } from '../../../shared/hijri-months'

export type OccasionKey = 'ramadan' | 'lastTen' | 'eidFitr' | 'dhulHijjahTen' | 'arafah' | 'eidAdha' | 'tashreeq' | 'tasuaAshura'
/** «eid»: a celebration identity (the two Eids alone); «worship-season»: content and reminders, no decoration. */
export type OccasionType = 'eid' | 'worship-season'
/** The hour a switch happens within the day: at Maghrib (the next Hijri day begins with its night) or at Fajr. */
export type SwitchAt = 'maghrib' | 'fajr'
export type HijriDay = { month: number; day: number }

export type Occasion = {
  key: OccasionKey
  type: OccasionType
  /** First and last Hijri day, both inclusive (day 30 is the month's end, whether it has 29 or 30 days). */
  from: HijriDay
  to: HijriDay
  /** Inside another occasion: off whenever that one is off (the last ten inside Ramadan). */
  within?: OccasionKey
  /** The default hour of its switch (ينتظر المراجع الشرعي, occasions.md §5 question 1). */
  switchAt: SwitchAt
  /** Its section in relay/w1/topics/occasions.md (its verse, hadith and fatwa with their links). */
  evidence: string
}

/** The forbidden: never an occasion of this app (occasions.md §4; the calendar and the occasion line already leave them
 *  out, 0071-market/3-occasion.md). Their key or their day in the registry is refused. */
export const FORBIDDEN: readonly ({ key: string } & HijriDay)[] = [
  { key: 'mawlid', month: 3, day: 12 },
  { key: 'israMiraj', month: 7, day: 27 },
  { key: 'midShaban', month: 8, day: 15 },
  { key: 'hijriNewYear', month: 1, day: 1 },
]
const FORBIDDEN_WORDS = /mawlid|mawlood|milad|isra|miraj|mi'raj|shaban|sha'ban|newyear|new_year|hijri_?year|muharram_?1\b/i

const inSpan = (h: HijriDay, o: Pick<Occasion, 'from' | 'to'>) => {
  const n = h.month * 100 + h.day
  return n >= o.from.month * 100 + o.from.day && n <= o.to.month * 100 + o.to.day
}

/** The registry's gate: an occasion whose key names a forbidden one, or whose days cover a forbidden day, is refused. */
export function register(list: readonly Occasion[]): readonly Occasion[] {
  for (const o of list) {
    if (FORBIDDEN_WORDS.test(o.key)) throw new Error(`occasions: «${o.key}» is forbidden (occasions.md §4)`)
    const bad = FORBIDDEN.find((f) => inSpan(f, o))
    if (bad) throw new Error(`occasions: «${o.key}» covers ${bad.key} (${bad.day}/${bad.month}), forbidden (occasions.md §4)`)
    if (o.to.month * 100 + o.to.day < o.from.month * 100 + o.from.day) throw new Error(`occasions: «${o.key}» ends before it begins`)
  }
  return Object.freeze([...list])
}

/** The registry: occasions.md §3, its table. */
export const OCCASIONS = register([
  { key: 'ramadan', type: 'worship-season', from: { month: 9, day: 1 }, to: { month: 9, day: 30 }, switchAt: 'maghrib', evidence: 'occasions.md §3.1' },
  { key: 'lastTen', type: 'worship-season', from: { month: 9, day: 21 }, to: { month: 9, day: 30 }, within: 'ramadan', switchAt: 'maghrib', evidence: 'occasions.md §3.2' },
  { key: 'eidFitr', type: 'eid', from: { month: 10, day: 1 }, to: { month: 10, day: 1 }, switchAt: 'fajr', evidence: 'occasions.md §3.3' },
  { key: 'dhulHijjahTen', type: 'worship-season', from: { month: 12, day: 1 }, to: { month: 12, day: 9 }, switchAt: 'fajr', evidence: 'occasions.md §3.4' },
  { key: 'arafah', type: 'worship-season', from: { month: 12, day: 9 }, to: { month: 12, day: 9 }, within: 'dhulHijjahTen', switchAt: 'fajr', evidence: 'occasions.md §3.5' },
  { key: 'eidAdha', type: 'eid', from: { month: 12, day: 10 }, to: { month: 12, day: 10 }, switchAt: 'fajr', evidence: 'occasions.md §3.6' },
  { key: 'tashreeq', type: 'worship-season', from: { month: 12, day: 11 }, to: { month: 12, day: 13 }, switchAt: 'fajr', evidence: 'occasions.md §3.7' },
  { key: 'tasuaAshura', type: 'worship-season', from: { month: 1, day: 9 }, to: { month: 1, day: 10 }, switchAt: 'fajr', evidence: 'occasions.md §3.8' },
])

/** What this build has built and turns on by default: Ramadan and the last ten. The others are registered and stay off
 *  until Talal sees their boards (talal-1216 rule 1) and the Sharia reviewer answers occasions.md §5; the server's file
 *  cannot turn them on. */
export const DEFAULT_ON: Readonly<Record<OccasionKey, boolean>> = Object.freeze({
  ramadan: true,
  lastTen: true,
  // islamic-art-1224.md: the two Eids' identity (the greeting on the home, the hanging stars) is built behind
  // VITE_OCC_LANTERNS; without it they stay off, whatever the server's file says. Built is not on: an Eid is on by the
  // server's word with its day alone (occasionOn, eidNow)
  eidFitr: import.meta.env.VITE_OCC_LANTERNS === 'on',
  dhulHijjahTen: false,
  arafah: false,
  eidAdha: import.meta.env.VITE_OCC_LANTERNS === 'on',
  tashreeq: false,
  tasuaAshura: false,
})

/** The server's part (web/public/config/hijri.json `occasions`): per occasion its kill switch and its hour; and for the
 *  two Eids alone the day announced (`date`, a civil day, YYYY-MM-DD), the time zones it was announced for (`zones`,
 *  IANA names), and how many days its look stands (`days`, 1 to 4; one when not said). `switchAt` «maghrib» begins an Eid at the
 *  Maghrib before its day. Both wait for the Sharia reviewer (occasions.md §5, questions 1 and 2) and are the server's, so that his
 *  answer needs no new version of the app; unsaid, an Eid is its day's Fajr to its Maghrib. */
export type OccasionConfig = Partial<Record<OccasionKey, { on?: boolean; switchAt?: SwitchAt; date?: string; zones?: string[]; days?: number }>>

const KEYS = new Set<string>(OCCASIONS.map((o) => o.key))
/** The two Eids: shown by the server's announcement alone (eidNow), never by a date computed here. */
export const isEid = (key: OccasionKey): boolean => key === 'eidFitr' || key === 'eidAdha'
/** Where an Eid shows when the server names no zones: the Kingdom's announcement, for the Kingdom. */
export const EID_ZONES: readonly string[] = ['Asia/Riyadh']

/** «2027-03-09» as a civil day; null for anything else, and for a day that does not exist. */
export function civilDay(s: unknown): Ymd | null {
  const m = typeof s === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(s) : null
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const t = new Date(Date.UTC(y, mo - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d ? { y, m: mo, d } : null
}
/** The civil day the server announced an Eid for, to a person known by these time zones (the saved place's, the phone's
 *  own): `on` is true, the day is a real one, and every zone of theirs is among those it was announced for. Null: not
 *  announced to them, so nothing may be said or planned of it (eid-rule.ts). No Hijri date is read here. */
export function announcedDay(key: OccasionKey, cfg: OccasionConfig, zones: readonly (string | null | undefined)[]): Ymd | null {
  const e = cfg[key]
  if (!isEid(key) || e?.on !== true) return null
  const own = zones.filter((z): z is string => !!z)
  const to = e.zones ?? EID_ZONES
  return own.length && own.every((z) => to.includes(z)) ? civilDay(e.date) : null
}
/** The Eids announced to a person (announcedDay), as civil days; null: not announced to them. */
export type EidDays = { readonly fitr: Ymd | null; readonly adha: Ymd | null }
export const eidDays = (cfg: OccasionConfig, zones: readonly (string | null | undefined)[]): EidDays => ({ fitr: announcedDay('eidFitr', cfg, zones), adha: announcedDay('eidAdha', cfg, zones) })

export const NO_EID_DAYS: EidDays = Object.freeze({ fitr: null, adha: null })

const dayNo = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / 86_400_000)
/** Whole days from `a` to `b`. */
export const daysApart = (a: Ymd, b: Ymd) => dayNo(b) - dayNo(a)
/** A civil day's Hijri date for the marks, the seasons and the reminders: `h` by the calendar, but near an Eid announced
 *  the days are counted from it: its day is the 1st of Shawwal or the 10th of Dhul-Hijjah, the day before it the last of
 *  Ramadan or Arafah, the three after the Adha the days of Tashreeq. The date the calendar and the home write stays theirs. */
export function announcedHijri<T extends HijriDay>(day: Ymd, h: T | null, eids: EidDays): T | null {
  if (!h) return h
  if (eids.fitr) {
    const n = daysApart(eids.fitr, day)
    if (n >= 0 && n < 29) return { ...h, month: 10, day: n + 1 }
    // before it, a day the calendar already gives to Shawwal is still Ramadan's
    if (n < 0 && n > -6 && h.month === 10) return { ...h, month: 9, day: 30 }
  }
  if (eids.adha) {
    const n = daysApart(eids.adha, day)
    if (n >= -9 && n < 19) return { ...h, month: 12, day: n + 10 }
    // and one it already gives to Dhul-Hijjah is still Dhul-Qa'dah's
    if (n < -9 && n > -15 && h.month === 12) return { ...h, month: 11, day: 30 }
  }
  return h
}
/** What the server sent, as it may be: anything not well formed is dropped (then the default stands), never guessed. */
export function parseOccasionConfig(raw: unknown): OccasionConfig {
  const out: OccasionConfig = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!KEYS.has(k) || !v || typeof v !== 'object') continue
    const x = v as Record<string, unknown>
    const one: NonNullable<OccasionConfig[OccasionKey]> = {}
    if (typeof x.on === 'boolean') one.on = x.on
    if (x.switchAt === 'maghrib' || x.switchAt === 'fajr') one.switchAt = x.switchAt
    // kept in every build: the Eid's identity is the switched build's, what may be said of an Eid is every build's
    if (isEid(k as OccasionKey)) {
      if (civilDay(x.date)) one.date = x.date as string
      // a list that is no list of names is nobody's, never everybody's
      if (Number.isInteger(x.days) && (x.days as number) >= 1 && (x.days as number) <= 4) one.days = x.days as number
      if ('zones' in x) one.zones = Array.isArray(x.zones) ? x.zones.filter((z): z is string => typeof z === 'string') : []
    }
    out[k as OccasionKey] = one
  }
  return out
}

const byKey = (k: OccasionKey) => OCCASIONS.find((o) => o.key === k)!

/** On in this build with this server file: built (DEFAULT_ON), not turned off by the server, and its parent on. */
export function occasionOn(key: OccasionKey, cfg: OccasionConfig = {}): boolean {
  const o = byKey(key)
  if (!DEFAULT_ON[key] || cfg[key]?.on === false) return false
  // an Eid is on by the server's own word with its day, never by default
  if (import.meta.env.VITE_OCC_LANTERNS === 'on' && isEid(key)) return cfg[key]?.on === true && !!civilDay(cfg[key]?.date)
  return o.within ? occasionOn(o.within, cfg) : true
}

export const switchAtOf = (key: OccasionKey, cfg: OccasionConfig = {}): SwitchAt => cfg[key]?.switchAt ?? byKey(key).switchAt

/** A day's Fajr and Maghrib (ms) at the person's place, or null without a place (then the civil day decides). */
export type DayTimes = (day: Ymd) => { fajr: number; maghrib: number } | null

/** The civil day whose Hijri date governs `now` for an occasion switching at `at`: after Maghrib the next day's (its
 *  night has begun); before Fajr the day before's (its day has not). Without a place, the civil day. */
export function governingDay(now: Date, timeZone: string, at: SwitchAt, times: DayTimes | null): Ymd {
  const today = ymdIn(now, timeZone)
  const t = times?.(today) ?? null
  if (!t) return today
  if (at === 'maghrib' && Number.isFinite(t.maghrib) && now.getTime() >= t.maghrib) return addDays(today, 1)
  if (at === 'fajr' && Number.isFinite(t.fajr) && now.getTime() < t.fajr) return addDays(today, -1)
  return today
}

/** A civil day's Umm al-Qura date after the total offset (read at its noon in UTC, as the calendar and the Ramadan page
 *  read it). Null where the engine has no Umm al-Qura: then no occasion at all. */
export const hijriOfDay = (d: Ymd, offset: number) => hijriParts(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), offset, 'UTC')

export type OccasionState = {
  key: OccasionKey
  type: OccasionType
  /** On now: in its days, and on (built, not killed). */
  active: boolean
  /** In its days by the date, whether on or not. */
  inDays: boolean
  /** On past its twenty-ninth, on the night nobody has said is still its own (`doubtfulEve`): what names a day waits. */
  waits: boolean
  on: boolean
  /** The Hijri date that governs it now (null for an Eid: none is computed for it), and its civil day. */
  hijri: { day: number; month: number; year: number } | null
  day: Ymd
}

export type OccasionContext = {
  now: Date
  timeZone: string
  /** The total Hijri offset (the person's and the server's, hijri.ts totalOffset). */
  offset: number
  config: OccasionConfig
  times: DayTimes | null
  /** The phone's own time zone, when it is not the saved place's: the person is away from that place, perhaps where the
   *  day is one of fasting (eidNow). */
  phoneZone?: string
  /** The Hijri months the server has said the beginning of, to this person (monthNumber). */
  named?: readonly number[]
}

/** Whether it is the Eid now, by the server's announcement alone (the rules at the head of this file): on, with its day;
 *  that civil day in every zone the person is known by (the saved place's, and the phone's own where it differs), each
 *  among the zones announced; between the day's Fajr and its Maghrib at the place (ينتظر المراجع الشرعي, occasions.md §5
 *  questions 1 and 2). No place, so no Fajr and no Maghrib: no Eid. */
export function eidNow(key: OccasionKey, c: OccasionContext): boolean {
  const zones = [c.timeZone, c.phoneZone ?? c.timeZone]
  const day = announcedDay(key, c.config, zones)
  if (!day || !occasionOn(key, c.config)) return false
  // (its look alone, from the evening before or for more than its day, where the server says so: OccasionConfig)
  const eve = c.config[key]?.switchAt === 'maghrib'
  const last = (c.config[key]?.days ?? 1) - 1
  if (zones.some((z) => { const n = daysApart(day, ymdIn(c.now, z)); return n < (eve ? -1 : 0) || n > last })) return false
  const from = eve ? c.times?.(addDays(day, -1))?.maghrib : c.times?.(day)?.fajr
  const to = c.times?.(addDays(day, last))?.maghrib
  return from !== undefined && to !== undefined && c.now.getTime() >= from && c.now.getTime() < to
}

/** On the night after a month's twenty-ninth, from its Maghrib to the next day's Fajr, while nobody has said whether the month goes
 *  on: that twenty-ninth, whose look stays (islamic-art-1224.md, «الدخول والخروج: بإعلان الخادم لا بالحساب»). Null on every other
 *  night, by day, with no place, once the server has said the month (`named`, or by an Eid's day), and after thirty days. From
 *  the day's Fajr the calendar decides, for who has no word: no network, or another country. */
function doubtfulEve(c: OccasionContext, eids: EidDays): Ymd | null {
  const today = ymdIn(c.now, c.timeZone)
  const t = c.times?.(today)
  const now = c.now.getTime()
  if (!t || !Number.isFinite(t.fajr) || !Number.isFinite(t.maghrib) || (now >= t.fajr && now < t.maghrib)) return null
  const next = now < t.fajr ? today : addDays(today, 1)
  const eve = addDays(next, -1)
  const h = hijriOfDay(next, c.offset)
  const last = announcedHijri(eve, hijriOfDay(eve, c.offset), eids)
  const first = announcedHijri(next, h, eids)
  // (a day counted from an Eid announced is another object than the calendar's: it has been said)
  return h && last && first === h && first.month !== last.month && last.day < 30 && !c.named?.includes(monthNumber(h.year, h.month)) ? eve : null
}

/** Every registered occasion's state now. */
export function occasionsAt(c: OccasionContext): OccasionState[] {
  const eids = eidDays(c.config, [c.timeZone, c.phoneZone])
  const eve = doubtfulEve(c, eids)
  return OCCASIONS.map((o) => {
    // (the build's switch written at each place: a build without it, where no Eid is ever on, carries none of the rule)
    if (import.meta.env.VITE_OCC_LANTERNS === 'on' && isEid(o.key)) {
      const now = eidNow(o.key, c)
      return { key: o.key, type: o.type, active: now, inDays: now, waits: false, on: occasionOn(o.key, c.config), hijri: null, day: ymdIn(c.now, c.timeZone) }
    }
    const at = switchAtOf(o.key, c.config)
    const held = at === 'maghrib' ? eve : null
    const day = held ?? governingDay(c.now, c.timeZone, at, c.times)
    const hijri = announcedHijri(day, hijriOfDay(day, c.offset), eids)
    const inDays = !!hijri && inSpan(hijri, o)
    const on = occasionOn(o.key, c.config)
    return { key: o.key, type: o.type, active: inDays && on, inDays, waits: inDays && !!held, on, hijri, day }
  })
}

/** The occasions on now, in the registry's order (none: the ordinary app). */
export const activeKeys = (s: readonly OccasionState[]): OccasionKey[] => s.filter((x) => x.active).map((x) => x.key)

/** Whether a civil day is in an occasion's days by its date (the suhoor's days: the alarm before that day's Fajr is in
 *  its night, so the civil day's own date is the occasion's), with the occasion on. `eids`: the Eids announced, which end
 *  Ramadan on their day (announcedHijri). */
export function occasionOnDay(key: OccasionKey, d: Ymd, offset: number, cfg: OccasionConfig = {}, eids: EidDays = NO_EID_DAYS): boolean {
  // never an Eid's: its day is announced, not computed (eidNow)
  if (isEid(key) || !occasionOn(key, cfg)) return false
  const h = announcedHijri(d, hijriOfDay(d, offset), eids)
  return !!h && inSpan(h, byKey(key))
}

// ---------------------------------------------------------------------------------------------------------------------
// Never mid-reading or mid-prayer

/** What made the app look again: a launch (nothing on the screen yet), a return to the foreground, a screen change. */
export type Trigger = 'launch' | 'resume' | 'screen'
export type Moment = {
  now: number
  /** The home page at rest (App.tsx, as «يتوفر إصدار جديد» takes it): no reading, no question, no sheet open. */
  atRest: boolean
  /** The prayers' quiet windows around now (update-rules.ts quietWindows of review.ts bellTimes). */
  quiet: readonly [number, number][]
}

// Any app-wide identity built later (a whole look for Ramadan or an Eid, not just the Ramadan card) must ask for rest
// on a screen change too, `atRest` and `!inQuiet`, before it switches: a screen change here needs only the quiet
// window, because the card and the page it governs change no screen the person is on (occasions-148 review).
/** Whether a new state may show now. A launch: always. A return: only at rest (a reading left open stays as it was) and
 *  outside a prayer's quiet window. A screen change: outside a prayer's quiet window (the screen left is no reading any
 *  more). Otherwise the switch waits for the next one of these. */
export function mayApply(trigger: Trigger, m: Moment): boolean {
  if (trigger === 'launch') return true
  if (inQuiet(m.now, m.quiet)) return false
  return trigger === 'screen' || m.atRest
}

/** The keys shown after a trigger: the new ones when they may show, else those shown before (none before: the new). */
export function latch(shown: readonly OccasionKey[] | null, wanted: readonly OccasionKey[], trigger: Trigger, m: Moment): readonly OccasionKey[] {
  if (shown === null || mayApply(trigger, m)) return wanted
  return shown
}
