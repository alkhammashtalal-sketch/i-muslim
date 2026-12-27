// The optional reminders of add-on 0072-add30 §5, all off by default, under the adhkar reminders in the app's
// settings: Friday (Surat al-Kahf, and sending much salawat on the Prophet ﷺ), fasting al-ayyam al-bid and Monday and
// Thursday (each the evening before, so the night can be planned), and «اسم الله لليوم» in the morning. Each carries its
// hadith from HadeethEnc (data/reminders.json): a quote that is a verbatim part of its text, the reader's language only
// when HadeethEnc has the hadith in it and the Arabic always (CLAUDE.md §4), and the grade and takhrij as the Arabic row
// gives them (rule 10). Its page (/today/reminder/<kind>) shows the whole hadith from D1 by its id, with its link.
// They share the 64 pending notifications with the bells and the adhkar reminders (bells.ts planAlerts). Pure, no
// Capacitor: worker/test/reminders-0072.test.ts.
// Named imports, so that with REMINDER_VIRTUE off the build leaves the hadiths out of the app altogether (Vite keeps a
// JSON file's unused named exports out of the bundle): only the names' rotation ships.
import { hadiths, names } from '../../../data/reminders.json'
import fridayData from '../../../data/reminder-friday.json'
import { hijriParts } from '../daily/hijri'
import type { DayTimes, Ymd } from '../daily/prayer'
import { dayWord, forbidden, NO_EIDS, type Eids } from '../occasions/eid-rule'
import { FAST_HADITHS, fastDayYmd, type FastReason } from '../v2/daily/fasting-model'
import { capital, tomorrowLine } from '../v2/daily/fasting-line'
import { FAST } from '../v2/daily/strings-fasting'
import { REMINDER_TEXT } from './reminder-strings'
// The seasons' words (B16) only as a type: the premium planner (calendar-plan.ts) and screens hand them in, so a build
// without VITE_POLISH_CALENDAR carries none of them (the flag-off Android folder, budget-0072-add160).
import type { SeasonReminderText } from './season-reminder-strings'
/** The seasons' words in every language (season-reminder-strings.ts SEASON_REMINDER_TEXT). */
export type SeasonTexts = Readonly<Record<string, SeasonReminderText>>
import { lineBeside, type Method2File } from '../v2/method2/m2-model'
import { peekMethod2 } from '../v2/method2/m2-cache'

export type ReminderKind = 'friday' | 'fastBid' | 'fastMonThu' | 'nameDay'
export const REMINDER_KINDS: readonly ReminderKind[] = ['friday', 'fastBid', 'fastMonThu', 'nameDay']

/** The seasons' fasting reminders (B16, relay/w1/topics/calendar-premium.md, add-on 19:10 §2), each the evening before,
 *  after Maghrib by the minutes of `fastSeasonMin`, off by default: Arafah (the evening of 8 Dhul-Hijjah), Tasu'a and
 *  Ashura (the evenings of 8 and 9 Muharram), six of Shawwal (the evening of the Eid once it is announced, else the
 *  evening after the calendar's, so it never calls to a fast on the Eid; one reminder) and the ten of Dhul-Hijjah (the evening of the last day of Dhul-Qa'dah). Their line is the calendar's own «غدًا…» words and their
 *  evidence the approved rows of data/fasting-days.json as they are (web/scripts/reminders-dist-check.mjs). */
export type SeasonId = 'fastArafah' | 'fastAshura' | 'fastShawwal' | 'fastDhulHijjah'
export const SEASON_IDS: readonly SeasonId[] = ['fastArafah', 'fastAshura', 'fastShawwal', 'fastDhulHijjah']
/** The alert kind they share: no two of them fall on one evening, so one id slot a day (bells.ts ALL_KINDS). */
export type SeasonKind = 'fastSeason'
export const SEASON_KIND: SeasonKind = 'fastSeason'
/** Each switch's tomorrow, by the Hijri date of the day after the evening, and the row of data/fasting-days.json. */
export const SEASON_DAYS: Record<SeasonId, { month: number; days: number[]; reasons: FastReason[] }> = {
  fastArafah: { month: 12, days: [9], reasons: ['arafah'] },
  fastAshura: { month: 1, days: [9, 10], reasons: ['tasua', 'ashura'] },
  // the day after the Eid announced; by the calendar alone, the day after that (firstSix)
  fastShawwal: { month: 10, days: [2], reasons: ['six_shawwal'] },
  fastDhulHijjah: { month: 12, days: [1], reasons: ['dhul_hijjah_ten'] },
}

/** The choice: each switch and its minutes (Friday and the name after sunrise; the fasting ones after Maghrib). */
export type ExtraReminders = { friday: boolean; fastBid: boolean; fastMonThu: boolean; nameDay: boolean; fridayMin: number; fastBidMin: number; fastMonThuMin: number; nameDayMin: number } & Record<SeasonId, boolean> & { fastSeasonMin: number }
export const EXTRA_DEFAULTS: ExtraReminders = { friday: false, fastBid: false, fastMonThu: false, nameDay: false, fridayMin: 60, fastBidMin: 30, fastMonThuMin: 30, nameDayMin: 30, fastArafah: false, fastAshura: false, fastShawwal: false, fastDhulHijjah: false, fastSeasonMin: 30 }
/** The minutes offered, as the adhkar reminders (bells.ts ADHKAR_MINUTES). */
export const EXTRA_MINUTES = [5, 15, 30, 45, 60] as const
export const extraMinutes = (n: unknown, fallback: number) => ((EXTRA_MINUTES as readonly number[]).includes(n as number) ? (n as number) : fallback)
/** What each reminder's time follows. */
export const ANCHOR: Record<ReminderKind, 'sunrise' | 'maghrib'> = { friday: 'sunrise', fastBid: 'maghrib', fastMonThu: 'maghrib', nameDay: 'sunrise' }
export const minKey = (k: ReminderKind) => `${k}Min` as const

export const anyExtraOn = (r: ExtraReminders | undefined) => !!r && (REMINDER_KINDS.some((k) => r[k]) || SEASON_IDS.some((k) => r[k]))

/** The choice with the seasons' five switches off: what bells.ts planAlerts plans (the seasons are calendar-plan.ts's). */
export const withoutSeasons = (r: ExtraReminders): ExtraReminders => (SEASON_IDS.some((k) => r[k]) ? { ...r, fastArafah: false, fastAshura: false, fastShawwal: false, fastDhulHijjah: false } : r)
/** The seasons' switches alone, every other reminder off (calendar-plan.ts: remindersOfDay then says the season's only). */
export const seasonsOnly = (r: ExtraReminders): ExtraReminders => ({ ...EXTRA_DEFAULTS, fastArafah: r.fastArafah, fastAshura: r.fastAshura, fastShawwal: r.fastShawwal, fastDhulHijjah: r.fastDhulHijjah, fastSeasonMin: r.fastSeasonMin })

export function readExtra(v: Partial<ExtraReminders> | null | undefined): ExtraReminders {
  const o = v ?? {}
  const r = { ...EXTRA_DEFAULTS }
  for (const k of REMINDER_KINDS) {
    r[k] = o[k] === true
    r[minKey(k)] = extraMinutes(o[minKey(k)], EXTRA_DEFAULTS[minKey(k)])
  }
  // the seasons' switches only in the premium calendar's build (B16): a phone that once ran it keeps nothing ringing
  // in the other (the flag written out, so the other build folds it away)
  if (import.meta.env.VITE_POLISH_CALENDAR === 'on') for (const k of SEASON_IDS) r[k] = o[k] === true
  r.fastSeasonMin = extraMinutes(o.fastSeasonMin, EXTRA_DEFAULTS.fastSeasonMin)
  return r
}

export type ReminderHadith = { id: string; version: string; gradeAr: string; attributionAr: string; quote: Record<string, string>; translated: string[] }
/**
 * The reminders' hadiths (their «فضل»): on since the coordinator approved their texts (add-on 0072-add48, the review
 * relay/w1/0072-review-queue/reminders.html; before it they were off, add-on 0072-add34 §أ3): 10108, 5908 and
 * 64673 (Friday's 65928 left out by add-on 0072-add87: general, not about Friday, add-on 0072-add80 §3), with the quotes, grades and takhrij of data/reminders.json. Off, each reminder would be its own line only and
 * its page would have no hadith (the bundle then carries none of them). web/scripts/reminders-dist-check.mjs checks
 * after each build that what ships is the approved three and nothing else.
 */
export const REMINDER_VIRTUE: boolean = true
export type ReminderHadiths = Partial<Record<ReminderKind, ReminderHadith>>
/** The hadiths while REMINDER_VIRTUE is on (it is): off, the build would carry none of their texts (Opus review of c9b80f1). */
export const REMINDER_HADITHS: ReminderHadiths = REMINDER_VIRTUE ? (hadiths as ReminderHadiths) : {}
/** Friday's evidence (add-on 0072-add99 §3, batch 1.2): Abu Dawud 1047 from sunnah.com (source ي, not in HadeethEnc, so
 *  not read from D1): its text as the page writes it, the quote shown under the reminder, the grade and who graded it,
 *  and the link; and for Surat al-Kahf the Dorar's link alone, with no grade and no text stored (CLAUDE.md §2). Off
 *  with REMINDER_VIRTUE, as the others. */
export type FridayEvidence = { friday: { source: string; ref: string; url: string; bookAr: string; number: number; text: string; quote: string; gradeAr: string }; kahf: { source: string; url: string; labelAr: string } }
export const FRIDAY_EVIDENCE: FridayEvidence | null = REMINDER_VIRTUE ? (fridayData as FridayEvidence) : null
/** «سنن أبي داود ١٠٤٧»: the book's Arabic name and its number in Arabic-Indic digits, as an Arabic line. */
export const fridaySource = (f: FridayEvidence['friday']) => `${f.bookAr} ${new Intl.NumberFormat('ar-u-nu-arab', { useGrouping: false }).format(f.number)}`

/** The hadiths the reminders' pages read by id: they go into the app's offline copy (web/scripts/native-offline-gen.ts),
 *  only while they are shown. */
export const reminderHadithIds = (h: ReminderHadiths = REMINDER_HADITHS) => REMINDER_KINDS.map((k) => h[k]?.id).filter((x): x is string => !!x)

/** The page a reminder opens: its words, the hadith with its link, and the way on (the sura, the name, the calendar). */
export const reminderPath = (k: ReminderKind) => `/today/reminder/${k}`
export const isReminderKind = (k: unknown): k is ReminderKind => (REMINDER_KINDS as readonly unknown[]).includes(k)

const DAY_MS = 86_400_000
/** The weekday of a civil date (0 Sunday … 5 Friday, 6 Saturday), with no time zone involved. */
export const weekday = (d: Ymd) => new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()
const nextDay = (d: Ymd): Ymd => {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + 1))
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }
}
/** The Umm al-Qura date of a civil date, with the Hijri offset the calendar and the date card apply (the user's and the
 *  server's, hijri.ts totalOffset): noon UTC of that date read in UTC, so no time zone moves it. Null when the engine
 *  lacks Umm al-Qura (no fasting-day reminder then, rather than a guessed date). */
export const hijriOf = (d: Ymd, offset: number) => hijriParts(new Date(Date.UTC(d.y, d.m - 1, d.d, 12)), offset, 'UTC')

/** A day on which no voluntary fast is reminded: Ramadan (its fast is the obligation), the two Eids (1 Shawwal,
 *  10 Dhu al-Hijjah; HadeethEnc 10603, agreed upon: «ولا صوم في يومين: الفطر والأضحى») and the days of Tashreeq (11–13
 *  Dhu al-Hijjah; HadeethEnc 65519, Muslim: «أيام التشريق أيام أكل وشرب»). */
export const noVoluntaryFast = (h: { day: number; month: number }) => h.month === 9 || forbidden(h)

/** The day of Shawwal the six are first reminded of: the second, after the Eid announced; with nothing announced the third
 *  by the calendar, for the second may be the Eid (occasions/eid-rule.ts). */
export const firstSix = (announced: boolean) => (announced ? 2 : 3)

/** The name of a Riyadh date, by the daily names file's rule (its epoch and order, copied into data/reminders.json without the readings, which reach the app from the server only): days from the epoch, mod the entries, never negative. */
export function nameOfRiyadhDay(day: string): string {
  const list = names.list
  const d = Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${names.epoch}T00:00:00Z`)) / DAY_MS)
  return list[((d % list.length) + list.length) % list.length]
}
/** The Riyadh date (UTC+3, no daylight saving) at an instant: the day the name's card shows then. */
export const riyadhDay = (at: number) => new Date(at + 3 * 3600_000).toISOString().slice(0, 10)

/** Which of the day's fasting reminders apply on the evening of `day` (for the fast of the day after). The Monday and
 *  Thursday one gives way when tomorrow is also one of al-ayyam al-bid: one reminder that evening, not two. */
export function fastingFor(day: Ymd, offset: number, on: Pick<ExtraReminders, 'fastBid' | 'fastMonThu'>, eids: Eids = NO_EIDS): { bid?: 13 | 14 | 15; monThu?: 'mon' | 'thu' } {
  const tomorrow = nextDay(day)
  // never on an Eid or a day of Tashreeq, announced or not, nor on a day either may fall on (occasions/eid-rule.ts)
  const w = dayWord(tomorrow, offset, eids, day)
  if (!w || w.noFast || w.unsure || noVoluntaryFast(w.h)) return {}
  const h = w.h
  // never a day the calendar marks «لا يُصام» (also the 29th and 30th of Sha'ban): its notice says so instead (fastNotice)
  if (fastDayYmd(tomorrow, offset, eids, day)?.kind === 'not') return {}
  const bid = on.fastBid && (h.day === 13 || h.day === 14 || h.day === 15) ? (h.day as 13 | 14 | 15) : undefined
  const wd = weekday(tomorrow)
  const monThu = on.fastMonThu && !bid && (wd === 1 || wd === 4) ? (wd === 1 ? 'mon' : 'thu') : undefined
  return { ...(bid ? { bid } : {}), ...(monThu ? { monThu } : {}) }
}

/** The quote's marks per script: «…» for Arabic and Urdu, « … » for French, “…” for the others. */
const mark = (lang: string, q: string) => (lang === 'ar' || lang === 'ur' ? `«${q}»` : lang === 'fr' ? `« ${q} »` : `“${q}”`)

/** A reminder's body after its own line: the Arabic quote; the reader's language from HadeethEnc when it has it; then
 *  the grade and the takhrij as the Arabic row gives them. */
export function hadithLines(k: ReminderKind, lang: string, source: ReminderHadiths = REMINDER_HADITHS, friday: FridayEvidence | null = FRIDAY_EVIDENCE, m2: Method2File | null = peekMethod2(lang)): string[] {
  // Friday: the quote in Arabic in every language (sunnah.com's Arabic only; no machine translation, CLAUDE.md §4), then
  // the grade with who graded it and the book with its number.
  if (k === 'friday') return friday ? [mark('ar', friday.friday.quote), `${friday.friday.gradeAr} · ${fridaySource(friday.friday)}`, ...m2Lines({ grade: friday.friday.gradeAr, attribution: null }, lang, m2)] : []
  const h = source[k]
  if (!h?.quote.ar) return []
  const out = [mark('ar', h.quote.ar)]
  if (lang !== 'ar' && h.quote[lang]) out.push(mark(lang, h.quote[lang]))
  out.push(`${h.gradeAr} · ${h.attributionAr}`)
  out.push(...m2Lines({ grade: h.gradeAr, attribution: h.attributionAr }, lang, m2))
  return out
}

/** Under the Arabic grade line, its reviewed method 2 line in the reader's language with the language's own «ترجمة
 *  آلية» (add-on 0072-add163 §ب): when the language's file is already read (the planner does not wait for it), and
 *  none in Arabic or in a language still in draft. */
function m2Lines(ar: { grade: string | null; attribution: string | null }, lang: string, m2: Method2File | null): string[] {
  const b = lineBeside(ar, null, m2, lang)
  if (!b) return []
  const line = [b.grade, b.attribution].filter(Boolean).join(' · ')
  return [m2?.mark ? `${line} (${m2.mark})` : line]
}

export type ReminderAlert = { kind: ReminderKind | SeasonKind; at: number; title: string; body: string; url: string; eidEve?: true }
/** «غدًا عيد الفطر» for a phone that hears of it after the reminder's minute (the court announces the Fitr after the Maghrib,
 *  the server from 19:00): the eve, and the moment this phone says it, once (native/eid-late.ts keeps it). */
export type EidLate = { day: string; at: number }
/** An evening's reminders still to come at `now`: those ahead of it, and the word of an Eid announced late. Pure. */
export function stillToSay(list: readonly ReminderAlert[], day: Ymd, now: number, late?: EidLate | null): Omit<ReminderAlert, 'eidEve'>[] {
  const eve = `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`
  return list.flatMap(({ eidEve, ...r }) => (r.at > now ? [r] : eidEve && late?.day === eve && late.at > now ? [{ ...r, at: late.at }] : []))
}

/** The season reminded on the evening of `day` (for the fast of the day after), or null: the first switch that is on
 *  and names tomorrow, never a day the calendar does not mark «يُستحب صيامه» (so never in Ramadan, on an Eid or a day of
 *  Tashreeq). Its reason is the row of data/fasting-days.json the day takes its words and its evidence from. */
export function seasonFor(day: Ymd, offset: number, on: Pick<ExtraReminders, SeasonId>, eids: Eids = NO_EIDS): { id: SeasonId; reason: FastReason } | null {
  if (!SEASON_IDS.some((k) => on[k])) return null
  const tomorrow = nextDay(day)
  const w = dayWord(tomorrow, offset, eids, day)
  if (!w || w.noFast || w.unsure || noVoluntaryFast(w.h)) return null
  const h = w.h
  const fd = fastDayYmd(tomorrow, offset, eids, day)
  if (fd?.kind !== 'recommended') return null
  for (const id of SEASON_IDS) {
    const s = SEASON_DAYS[id]
    if (!on[id] || h.month !== s.month) continue
    const i = (id === 'fastShawwal' ? [firstSix(w.announced)] : s.days).indexOf(h.day)
    if (i >= 0 && fd.reasons.includes(s.reasons[i])) return { id, reason: s.reasons[i] }
  }
  return null
}

/** A season reminder's body after its line: its row of data/fasting-days.json as hadithLines gives the others', the
 *  Arabic quote, the reader's language from HadeethEnc when the row has it, then the grade and the takhrij. */
export function seasonHadithLines(reason: FastReason, lang: string, m2: Method2File | null = peekMethod2(lang)): string[] {
  const h = FAST_HADITHS[reason]
  if (!h?.quote.ar) return []
  const out = [mark('ar', h.quote.ar)]
  if (lang !== 'ar' && h.quote[lang]) out.push(mark(lang, h.quote[lang]))
  out.push(`${h.gradeAr} · ${h.attributionAr}`)
  out.push(...m2Lines({ grade: h.gradeAr, attribution: h.attributionAr }, lang, m2))
  return out
}

/** The fasting calendar's evening notice (add-on 0072-add156 §2): with a fasting reminder on, the evening before a day
 *  not fasted that the reminder would have named (a Monday or Thursday, the 13th to the 15th) or before either Eid, a
 *  line in place of the reminder: «غدًا عيد الفطر: لا يُصام» (once announced), «غدًا من أيام التشريق: لا يُصام», «غدًا قبل رمضان بيوم:
 *  لا يُصام إلا لعادة أو قضاء أو نذر», with «بحسب التقويم، والعبرة بإعلان الرؤية» under the Eids and the days before
 *  Ramadan. Its evidence is the calendar's (a tap opens it); no hadith in the notice (the reminders carry the three
 *  approved alone, web/scripts/reminders-dist-check.mjs). Null when tomorrow is not such a day. */
export function fastNotice(day: Ymd, offset: number, on: Pick<ExtraReminders, 'fastBid' | 'fastMonThu'>, lang: string, eids: Eids = NO_EIDS): { kind: ReminderKind; lines: string[] } | null {
  if (!on.fastBid && !on.fastMonThu) return null
  const tomorrow = nextDay(day)
  // (an Eid the server has not announced is no Eid here: nothing is said of tomorrow, eid-rule.ts)
  const fd = fastDayYmd(tomorrow, offset, eids, day)
  if (fd?.kind !== 'not') return null
  const h = dayWord(tomorrow, offset, eids, day)?.h
  const w = weekday(tomorrow)
  const eid = fd.reasons.includes('eid_fitr') || fd.reasons.includes('eid_adha')
  const named = (on.fastMonThu && (w === 1 || w === 4)) || (on.fastBid && !!h && h.day >= 13 && h.day <= 15)
  if (!eid && !named) return null
  const line = tomorrowLine(fd, w, (FAST as Record<string, unknown>)[lang] ? (lang as keyof typeof FAST) : 'ar')
  if (!line) return null
  const kind: ReminderKind = on.fastMonThu && (w === 1 || w === 4 || !on.fastBid) ? 'fastMonThu' : 'fastBid'
  return { kind, lines: line.sighting ? [line.text, line.sighting] : [line.text] }
}

/** The evening before a day the person intends to fast (B16, «نويتُ صيامه»): the calendar's «غدًا…» line of that day
 *  when it has one, or «غدًا يوم نويتَ صيامه»; after Maghrib by the seasons' minutes; never before a day «لا يُصام». It
 *  takes the seasons' slot: planAlerts says it only on an evening with no other fasting reminder. */
export function intendedReminder(day: Ymd, t: Pick<DayTimes, 'maghrib'>, r: ExtraReminders | undefined, lang: string, offset: number, intended: readonly string[], text: SeasonTexts, eids: Eids = NO_EIDS): ReminderAlert | null {
  const tomorrow = nextDay(day)
  const key = `${tomorrow.y}-${String(tomorrow.m).padStart(2, '0')}-${String(tomorrow.d).padStart(2, '0')}`
  if (!intended.includes(key)) return null
  const w = dayWord(tomorrow, offset, eids, day)
  if (w?.noFast || w?.unsure) return null
  // never of a day of Ramadan: it was intended before the month was announced (fasting-moon.ts)
  if (w?.h.month === 9) return null
  const fd = fastDayYmd(tomorrow, offset, eids, day)
  if (fd?.kind === 'not') return null
  const L = text[lang] ? lang : 'ar'
  const st = text[L]
  const line = tomorrowLine(fd, weekday(tomorrow), ((FAST as Record<string, unknown>)[L] ? L : 'ar') as keyof typeof FAST)
  const at = t.maghrib.getTime() + (r?.fastSeasonMin ?? EXTRA_DEFAULTS.fastSeasonMin) * 60_000
  if (!Number.isFinite(at)) return null
  return { kind: SEASON_KIND, at, title: st.intendTitle, body: line ? [line.text, ...(line.sighting ? [line.sighting] : [])].join('\n') : st.intendLine, url: '/today/calendar' }
}

/** The reminders of one civil day of the place, after `now` (the planner keeps the 64). A season's reminder needs its
 *  words (`seasonText`, B16's planner only); without them a season that evening says nothing here, its evening's
 *  Monday-Thursday or white days' reminder still giving way to it. */
export function remindersOfDay(day: Ymd, t: Pick<DayTimes, 'sunrise' | 'maghrib'>, r: ExtraReminders, lang: string, hijriOffset: number, source: ReminderHadiths = REMINDER_HADITHS, seasonText?: SeasonTexts, eids: Eids = NO_EIDS): ReminderAlert[] {
  const s = REMINDER_TEXT[lang] ?? REMINDER_TEXT.ar
  const L = REMINDER_TEXT[lang] ? lang : 'ar'
  const at = (k: ReminderKind) => t[ANCHOR[k]].getTime() + r[minKey(k)] * 60_000
  const out: ReminderAlert[] = []
  const push = (kind: ReminderKind, title: string, lines: string[], when = at(kind)) => {
    if (!Number.isFinite(when)) return
    out.push({ kind, at: when, title, body: [...lines, ...hadithLines(kind, L, source)].join('\n'), url: reminderPath(kind) })
  }
  // a call by the person's own «±» alone, near an Eid the calendar has without it: with the sighting's line (eid-rule.ts `byOwn`)
  const decides = (fs: { sighting: string }) => (dayWord(nextDay(day), hijriOffset, eids, day)?.byOwn ? [capital(fs.sighting)] : [])
  if (r.friday && weekday(day) === 5) push('friday', s.fridayTitle, [s.fridayLine])
  // A season first (add-on 19:10 §2): one fasting reminder an evening, so the Monday and Thursday one and the white
  // days' give way to it that evening, as the Monday and Thursday one gives way to the white days'.
  const season = seasonFor(day, hijriOffset, r, eids)
  if (season) {
    const fs = FAST[L as keyof typeof FAST] ?? FAST.ar
    const st = seasonText ? (seasonText[L] ?? seasonText.ar) : null
    const line = fs.tomorrow.replace('{day}', fs.names[season.reason as keyof typeof fs.names]).replace('{status}', fs.status[season.reason === 'six_shawwal' ? 'recSix' : 'rec'])
    const when = t.maghrib.getTime() + r.fastSeasonMin * 60_000
    if (st && Number.isFinite(when)) out.push({ kind: SEASON_KIND, at: when, title: st.title[season.id], body: [line, ...decides(fs), ...seasonHadithLines(season.reason, L)].join('\n'), url: '/today/calendar' })
  } else if (r.fastBid || r.fastMonThu) {
    // The day's line, then what the fasting calendar says of it (add-on 0072-add156 §2): «غدًا الاثنين: يُستحب صيامه».
    const fs = FAST[L as keyof typeof FAST] ?? FAST.ar
    const said = (line: string) => [fs.join.replace('{line}', line).replace('{status}', fs.status.rec), ...decides(fs)]
    const notice = fastNotice(day, hijriOffset, r, L, eids)
    if (notice) {
      const when = at(notice.kind)
      const eve = dayWord(nextDay(day), hijriOffset, eids, day)
      if (Number.isFinite(when)) out.push({ kind: notice.kind, at: when, title: fs.noticeTitle, body: notice.lines.join('\n'), url: '/today/calendar', ...(eve?.eid && eve.announced ? { eidEve: true as const } : {}) })
    } else {
      const f = fastingFor(day, hijriOffset, r, eids)
      if (f.bid) push('fastBid', s.bidTitle, said(s.bidLine[f.bid]))
      if (f.monThu) push('fastMonThu', f.monThu === 'mon' ? s.monTitle : s.thuTitle, said(f.monThu === 'mon' ? s.monLine : s.thuLine))
    }
  }
  if (r.nameDay) {
    const when = at('nameDay')
    if (Number.isFinite(when)) push('nameDay', s.nameTitle, [nameOfRiyadhDay(riyadhDay(when))], when)
  }
  return out
}
