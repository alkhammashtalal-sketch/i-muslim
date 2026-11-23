// «قصة وفائدة» (add-on 0072-add246 §4): an opt-in local notification, once a day or less, with a short truthful opening
// line from a text the app already carries, which opens that text whole with its source. Off by default, its group in
// «التنبيهات» (StorySettings.tsx). Planned with the bells on the device (bells.ts planAlerts, notify.ts reschedule):
// no server, no cost, and it works with no connection. Pure, no Capacitor: worker/test/story-notif-0072-add246.test.ts.
//
// The sources (§4.4), only those already in the app, never from memory:
//   - «سبب النزول»: the HadeethEnc hadiths of category 14 the ayah panel shows (shared/asbab.ts ASBAB_INDEX: only the
//     accepted links); its rows are in the app's offline copy, and the hadith page shows it with its source.
//   - «الحديث القدسي لليوم»: the day's number from the app's own files (v2/home/qudsi/bundle.ts, add-on 0072-add236),
//     the same number the home card shows that day; outside Arabic only where HadeethEnc has its human translation (the
//     card's rule: never the Arabic alone).
//   - «اسم الله لليوم»: the day's name card by the daily names file's rotation (data/reminders.json `names`, the same
//     as the card and the Name of the day reminder).
//   - «من أقوال السلف»: the day's saying (data/salaf-daily.json); the Arabic interface only, as the card is (its §5 أ).
//   - A Companion's or a Successor's story (`story`): the app carries no such set yet, so it is not offered (STORY_SOURCED
//     leaves it out) until its source is decided. Nothing is chosen here in its place (CLAUDE.md §2, §9).
//
// The opening line (§4.3) is one of two things only, never words of our own about the text:
//   - the text's first line, verbatim, cut at a word with «…» (firstLineHook): the qudsi (its Arabic, or HadeethEnc's
//     human translation in the reader's language) and the salaf's saying;
//   - a fixed question the text answers, built from the item's reference alone (story-notif-strings.ts asbabQ, nameQ).
//
// The quiet rules (§4.5): never inside a prayer's window (review-rules.ts inPrayerWindow: 10 minutes before each of the
// six bells to 40 after; a time inside it moves to just after the window), never between 23:00 and 06:00 in the place's
// time, at most one a day, on the days the frequency picks (every day, every two days, once a week, counted from the
// day it was switched on), and never more than chosen. Each plan replaces the whole pending set (notify.ts), so a change
// of the choice, the place or the prayer times plans them again, and switching it off cancels every one.
import { names } from '../../../data/reminders.json'
import { ASBAB_INDEX } from '../../../shared/asbab'
import type { DayTimes, Ymd } from '../daily/prayer'
import { ymdIn } from '../daily/prayer'
import { num } from '../v2/daily/format'
import { bundleNumber } from '../v2/home/qudsi/bundle'
import { salafOfDay } from '../v2/daily/salaf/salaf-model'
import type { Lang } from '../../../shared/api'
import { atHourIn } from './occasions'
import { inPrayerWindow, PRAYER_AFTER_MS } from './review-rules'
import { storyText } from './story-notif-strings'

export type StoryType = 'story' | 'asbab' | 'qudsi' | 'name' | 'salaf'
/** Every type, in the settings' order. */
export const STORY_TYPES: readonly StoryType[] = ['story', 'asbab', 'qudsi', 'name', 'salaf']
/** The types whose source the app carries (see the head): `story` waits for its source. */
export const STORY_SOURCED: readonly StoryType[] = ['asbab', 'qudsi', 'name', 'salaf']
export type StoryEvery = 1 | 2 | 7
export const STORY_EVERY: readonly StoryEvery[] = [1, 2, 7]

/** The choice, on the device only. `from`: the civil day it was switched on (the frequency counts from it). */
export type StoryPrefs = { on: boolean; time: string; every: StoryEvery; types: StoryType[]; from: string | null }
export const STORY_DEFAULTS: StoryPrefs = { on: false, time: '10:00', every: 1, types: [...STORY_SOURCED], from: null }

/** The quiet hours: nothing from 23:00 to 06:00 in the place's time. */
export const QUIET_FROM = 23
export const QUIET_TO = 6
/** At most this many are pending at once, so the bells keep their room in the 64 (bells.ts IOS_PENDING_LIMIT). */
export const STORY_AHEAD = 10
/** The opening line's length at most, before «…». */
export const HOOK_MAX = 110

const TIME = /^(\d{2}):(\d{2})$/
/** «HH:MM» inside the allowed hours (06:00 to 22:59); null otherwise. */
export function storyTime(v: unknown): { h: number; m: number } | null {
  const x = typeof v === 'string' ? v.match(TIME) : null
  if (!x) return null
  const h = Number(x[1])
  const m = Number(x[2])
  if (h < QUIET_TO || h >= QUIET_FROM || m > 59) return null
  return { h, m }
}
const isDay = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(`${v}T00:00:00Z`))

/** A stored choice made whole: on only when stored on; an unknown time, frequency or type read as the defaults. */
export function readStory(v: Partial<StoryPrefs> | null | undefined): StoryPrefs {
  const o = v ?? {}
  const types = Array.isArray(o.types) ? STORY_TYPES.filter((t) => (o.types as unknown[]).includes(t)) : [...STORY_DEFAULTS.types]
  return {
    on: o.on === true,
    time: storyTime(o.time) ? (o.time as string) : STORY_DEFAULTS.time,
    every: (STORY_EVERY as readonly unknown[]).includes(o.every) ? (o.every as StoryEvery) : STORY_DEFAULTS.every,
    types,
    from: isDay(o.from) ? o.from : null,
  }
}

/** What the app carries for the reader's language, read on the device before planning (story-content.ts). */
export type QudsiBundle = { m: number; epoch: string; own: number[] | null; items: Record<number, { ar: string; tr: string | null }> }
export type StoryContent = {
  lang: string
  /** The qudsi files (null: the build has none, then no qudsi). */
  qudsi: QudsiBundle | null
  /** The suras' Arabic names (/offline/suras.json), for «سبب النزول» in Arabic; a missing one reads as its number. */
  suraName: Record<number, string>
  /** A name's reading in the reader's script (data/names-i18n), outside Arabic; a missing one keeps the Arabic. */
  namePron: Record<string, string>
}

/** The types offered in the interface language: the salaf's sayings in Arabic only (as their card), the qudsi where
 *  the language has HadeethEnc's translation of any (as its card). */
export function storyTypesFor(lang: string, content: Pick<StoryContent, 'qudsi'> | null): StoryType[] {
  return STORY_SOURCED.filter((t) => {
    if (t === 'salaf') return lang === 'ar'
    if (t === 'qudsi') return !content || !content.qudsi || lang === 'ar' || (content.qudsi.own?.length ?? 0) > 0
    return true
  })
}

/** On, with at least one offered type picked. */
export const storyOn = (p: StoryPrefs | undefined, lang?: string) => !!p?.on && p.types.some((t) => (lang ? storyTypesFor(lang, null) : STORY_SOURCED).includes(t))

/**
 * The text's first line, verbatim, cut at the last space before `max` characters (never inside a word), with «…» when
 * the text goes on. What precedes «…» is always the text's own beginning: no word is changed or added.
 */
export function firstLineHook(text: string, max = HOOK_MAX): string {
  const all = text.trim()
  const line = all.split(/\r?\n/)[0].trim()
  let head = line
  if (line.length > max) {
    const cut = line.slice(0, max + 1)
    const sp = cut.lastIndexOf(' ')
    head = sp > 0 ? cut.slice(0, sp) : Array.from(line).slice(0, max).join('')
  }
  // a cut never ends on a dangling mark or an opening quote
  if (head !== line) head = head.replace(/[\s،,؛;:\-–—(«"“]+$/u, '')
  return head.length < all.length ? `${head}…` : head
}

const DAY_MS = 86_400_000
const dayNumber = (d: Ymd) => Math.round(Date.UTC(d.y, d.m - 1, d.d) / DAY_MS)
const dayOf = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
/** The Riyadh date at an instant (UTC+3): the day the home's cards show then. */
const riyadhDay = (at: number) => new Date(at + 3 * 3600_000).toISOString().slice(0, 10)

/** The name card of a Riyadh day, by the daily names file's rotation: its number (1…) and its name. */
export function nameCardOfDay(day: string): { n: number; name: string } {
  const list = names.list
  const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${names.epoch}T00:00:00Z`)) / DAY_MS)
  const i = ((d % list.length) + list.length) % list.length
  return { n: i + 1, name: list[i] }
}

/** The ayat with an accepted «سبب النزول», in the mushaf's order, each with its soundest hadith first. */
export const ASBAB_AYAT: readonly { s: number; a: number; id: string }[] = Object.entries(ASBAB_INDEX)
  .map(([k, ids]) => {
    const m = k.match(/^quran:(\d+):(\d+)$/)!
    return { s: Number(m[1]), a: Number(m[2]), id: ids[0] }
  })
  .filter((x) => !!x.id)
  .sort((x, y) => x.s - y.s || x.a - y.a)

export type StoryItem = { type: StoryType; title: string; body: string; url: string; hook: 'first-line' | 'template' }

const L = (lang: string) => lang as Lang
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? `{${k}}`)

/** One type's item for the notification at `at` (of civil day `day`), or null where the language has none. */
export function storyItem(type: StoryType, at: number, day: Ymd, content: StoryContent): StoryItem | null {
  const lang = content.lang
  const s = storyText(lang)
  if (type === 'qudsi') {
    const q = content.qudsi
    if (!q) return null
    const n = bundleNumber(lang, riyadhDay(at), q.m, q.epoch, q.own ?? [])
    const it = n === null ? null : q.items[n]
    const text = lang === 'ar' ? it?.ar : it?.tr
    if (!n || !text?.trim()) return null
    return { type, title: s.qudsi, body: firstLineHook(text), url: `/today/qudsi/${n}`, hook: 'first-line' }
  }
  if (type === 'salaf') {
    if (lang !== 'ar') return null
    const c = salafOfDay(at)
    if (!c) return null
    return { type, title: s.salaf, body: firstLineHook(c.text), url: `/today/salaf/${c.n}`, hook: 'first-line' }
  }
  if (type === 'name') {
    const c = nameCardOfDay(riyadhDay(at))
    const name = lang === 'ar' ? c.name : (content.namePron[c.name] ?? c.name)
    return { type, title: s.name, body: fill(s.nameQ, { name }), url: `/today/name/${c.n}`, hook: 'template' }
  }
  if (type === 'asbab') {
    if (!ASBAB_AYAT.length) return null
    const x = ASBAB_AYAT[((dayNumber(day) % ASBAB_AYAT.length) + ASBAB_AYAT.length) % ASBAB_AYAT.length]
    const sura = lang === 'ar' ? (content.suraName[x.s] ?? num(x.s, 'ar')) : String(x.s)
    const v = { sura, s: lang === 'ar' ? num(x.s, 'ar') : num(x.s, L(lang)), a: num(x.a, lang === 'ar' ? 'ar' : L(lang)) }
    return { type, title: s.asbab, body: fill(s.asbabQ, v), url: `/hadith/${x.id}`, hook: 'template' }
  }
  return null
}

/** The hour and minute of an instant in a time zone. */
function wallOf(at: number, timeZone: string): { h: number; m: number } {
  const p = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(at))
  return { h: Number(p.find((x) => x.type === 'hour')!.value), m: Number(p.find((x) => x.type === 'minute')!.value) }
}
/** Whether an instant is inside the quiet hours (23:00–06:00) of the place. */
export const inQuietHours = (at: number, timeZone: string) => {
  const { h } = wallOf(at, timeZone)
  return h >= QUIET_FROM || h < QUIET_TO
}

/** The six bells' instants of a day (the prayer window's anchors, review-rules.ts). */
export const bellTimes = (t: Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>) => [t.fajr, t.sunrise, t.dhuhr, t.asr, t.maghrib, t.isha].map((d) => d.getTime()).filter(Number.isFinite)

/** The picked time moved out of any prayer's window (just after it), or null when it then falls in the quiet hours or
 *  on another day. */
export function clearTime(at: number, bells: readonly number[], day: Ymd, timeZone: string): number | null {
  let t = at
  for (let k = 0; k < bells.length + 1 && inPrayerWindow(t, bells); k++) {
    const hit = Math.max(...bells.filter((b) => inPrayerWindow(t, [b])))
    t = hit + PRAYER_AFTER_MS + 60_000
  }
  if (inPrayerWindow(t, bells) || inQuietHours(t, timeZone)) return null
  const d = ymdIn(new Date(t), timeZone)
  if (d.y !== day.y || d.m !== day.m || d.d !== day.d) return null
  return t
}

export type StoryAlert = { kind: 'story'; at: number; title: string; body: string; url: string; type: StoryType }

/** The notification of one civil day of the place, if the frequency picks that day, after `now`. */
export function storyOfDay(day: Ymd, t: Pick<DayTimes, 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>, p: StoryPrefs | undefined, content: StoryContent | null | undefined, timeZone: string, now: number): StoryAlert | null {
  if (!p || !content || !storyOn(p, content.lang)) return null
  const clock = storyTime(p.time)
  if (!clock) return null
  const diff = dayNumber(day) - (p.from ? dayNumber(dayOf(p.from)) : 0)
  if (diff < 0 || diff % p.every !== 0) return null
  const at = clearTime(atHourIn(day, clock.h, timeZone) + clock.m * 60_000, bellTimes(t), day, timeZone)
  if (at === null || at <= now) return null
  // the picked types in the settings' order, offered in the language; the day's turn first, the next where it has none
  const order = storyTypesFor(content.lang, content).filter((x) => p.types.includes(x))
  const slot = diff / p.every
  for (let k = 0; k < order.length; k++) {
    const item = storyItem(order[(slot + k) % order.length], at, day, content)
    if (item) return { kind: 'story', at, title: item.title, body: item.body, url: item.url, type: item.type }
  }
  return null
}
