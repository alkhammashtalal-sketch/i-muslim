// Add-on 0072-add30 §5: the optional reminders (Friday; fasting al-ayyam al-bid and Monday and Thursday, each the
// evening before; «اسم الله لليوم» in the morning), off by default, in the same 64 pending notifications as the bells
// and the adhkar reminders (web/src/native/bells.ts planAlerts, web/src/native/reminders.ts). Their hadiths
// (data/reminders.json) are checked here against HadeethEnc's rows when data/processed is there: every quote a verbatim
// part of the text, the grade and takhrij verbatim parts of the Arabic row, sahih or hasan only.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { LANG_REGISTRY } from '../../shared/langs'
import data from '../../data/reminders.json'
import namesDaily from '../../data/names-daily.json'
import { hijriParts } from '../../web/src/daily/hijri'
import { NO_EIDS } from '../../web/src/occasions/eid-rule'
import { fastDayYmd } from '../../web/src/v2/daily/fasting-model'
import { planWithCalendar } from '../../web/src/native/calendar-plan'
import { dayTimes, ymdIn, type Ymd } from '../../web/src/daily/prayer'
import { PRE_KINDS } from '../../web/src/native/pre-prayer'
import { ADHKAR_DEFAULTS, alertId, ALL_KINDS, DAY_SLOTS, IOS_PENDING_LIMIT, KINDS, PLAN_DAYS, planAlerts, type AdhkarTexts, type PlanInput } from '../../web/src/native/bells'
import { applyLocal, reschedule, toNotification, type AlertContext, type NotifyApi } from '../../web/src/native/notify'
import { REMINDER_TEXT } from '../../web/src/native/reminder-strings'
import {
  EXTRA_DEFAULTS,
  EXTRA_MINUTES,
  fastingFor,
  noVoluntaryFast,
  hadithLines,
  nameOfRiyadhDay,
  readExtra,
  REMINDER_HADITHS,
  REMINDER_KINDS,
  reminderHadithIds,
  reminderPath,
  REMINDER_VIRTUE,
  remindersOfDay,
  riyadhDay,
  SEASON_DAYS,
  SEASON_IDS,
  seasonFor,
  seasonHadithLines,
  type ExtraReminders,
  type ReminderHadiths,
} from '../../web/src/native/reminders'
import { SEASON_REMINDER_TEXT } from '../../web/src/native/season-reminder-strings'
import { parseRoute } from '../../web/src/quran/route'
import { toolHadithIds } from '../../web/scripts/native-offline-gen'
import { hadithLinesOf } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ALL = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']
const TEXTS: AdhkarTexts = { title: 'مسلم', morning: 'أذكار الصباح', evening: 'أذكار المساء', morningUrl: '/today/adhkar', eveningUrl: '/today/adhkar' }
const LANGS = ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi']
// The quotes are in every built language HadeethEnc has the hadith in (add-on 0072-add158 §1.6: the later ones too).
const BUILT = LANG_REGISTRY.filter((l) => l.status === 'built').map((l) => l.code as string)
const on = (p: Partial<ExtraReminders>): ExtraReminders => ({ ...EXTRA_DEFAULTS, ...p })
/** The hadiths as data/reminders.json holds them: the app's REMINDER_HADITHS is empty while REMINDER_VIRTUE is off. */
const H = data.hadiths as ReminderHadiths
const plan = (p: Partial<PlanInput> & { now: Date }) =>
  planAlerts({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', adhkarTexts: TEXTS, reminderHadiths: H, ...p })
const ymd = (s: string): Ymd => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })
const dayOf = (at: number) => {
  const d = ymdIn(new Date(at), RIYADH.timeZone)
  return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
}
const times = (d: Ymd) => dayTimes(RIYADH, d, { method: 'UmmAlQura', asr: 'shafi' })

describe('the hadiths on, as approved (add-on 0072-add48)', () => {
  // The approved rows, letter for letter: the quotes are data/reminders.json's (checked against HadeethEnc's own rows
  // below), the grade and takhrij exactly as the field writes them (al-ayyam al-bid keeps «حديث أبي ذر…»).
  const q = (k: keyof typeof data.hadiths) => `«${data.hadiths[k].quote.ar}»`
  // Friday: no HadeethEnc hadith (add-on 0072-add87: 65928 is general, not about Friday; add-on 0072-add80 §3); since
  // add-on 0072-add99 §3, Abu Dawud 1047 from sunnah.com under its line (data/reminder-friday.json, friday-0072.test.ts).
  const APPROVED = {
    friday: { id: null, lines: ['سورة الكهف، والإكثار من الصلاة على النبي ﷺ', '«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'] },
    // The day's line with what the fasting calendar says of it (add-on 0072-add156 §2), then the approved hadith lines.
    fastBid: { id: '10108', lines: ['غدًا الثالث عشر من الشهر الهجري: يُستحب صيامه', q('fastBid'), 'حديث أبي ذر حسن · حديث أبي ذر رواه الترمذي والنسائي وأحمد'] },
    fastMonThu: { id: '5908', lines: ['غدًا الاثنين: يُستحب صيامه', q('fastMonThu'), 'صحيح · حديث أبي هريرة الأول رواه الترمذي'] },
    nameDay: { id: '64673', lines: [null, q('nameDay'), 'صحيح · متفق عليه'] },
  } as const

  it('on: the app’s own hadiths are the three approved, nothing else of the data; none for Friday (add-on 0072-add87)', () => {
    expect(REMINDER_VIRTUE).toBe(true)
    expect(REMINDER_HADITHS).toEqual(data.hadiths)
    expect(Object.fromEntries(Object.entries(REMINDER_HADITHS).map(([k, h]) => [k, h!.id]))).toEqual({ fastBid: '10108', fastMonThu: '5908', nameDay: '64673' })
    expect(reminderHadithIds()).toEqual(['10108', '5908', '64673'])
    expect(JSON.stringify(data)).not.toContain('"65928"')
    // The evidence for the days not reminded is not shown, nor carried: 10603 (the two Eids) and 65519 (Tashreeq).
    const all = JSON.stringify(data)
    for (const id of ['10603', '65519']) {
      expect(reminderHadithIds()).not.toContain(id)
      expect(all).not.toContain(`"${id}"`)
    }
  })

  it('each reminder’s text is exactly the approved row, with the app’s own defaults', () => {
    const now = new Date('2026-11-18T09:00:00Z')
    const p = plan({ now, reminderHadiths: undefined, extra: on({ friday: true, fastBid: true, fastMonThu: true, nameDay: true }) })
    const first = (k: string, pred: (a: (typeof p)[number]) => boolean = () => true) => p.find((a) => a.kind === k && pred(a))!
    expect(first('friday').body.split('\n')).toEqual(APPROVED.friday.lines)
    expect(first('fastBid').body.split('\n')).toEqual(APPROVED.fastBid.lines)
    expect(first('fastMonThu', (a) => a.title === 'صيام الاثنين').body.split('\n')).toEqual(APPROVED.fastMonThu.lines)
    const n = first('nameDay')
    expect(n.body.split('\n')).toEqual([nameOfRiyadhDay(riyadhDay(n.at)), ...APPROVED.nameDay.lines.slice(1)])
    for (const k of REMINDER_KINDS) expect(hadithLines(k, 'ar')).toEqual(APPROVED[k].lines.slice(1))
  })

  it('Friday: no HadeethEnc hadith (add-on 0072-add87); Abu Dawud 1047 under its line (add-on 0072-add99 §3); al-Kahf has no virtue text', () => {
    expect(hadithLines('friday', 'ar')).toEqual(['«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
    expect(hadithLines('friday', 'en')).toEqual(['«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
    // Our own words: the day and the two deeds, no virtue and no promise.
    for (const l of LANGS) for (const t of [REMINDER_TEXT[l].fridayLine, REMINDER_TEXT[l].fridayTitle, REMINDER_TEXT[l].fridayWhen]) expect(t, l).not.toMatch(/فضل|virtue|reward|ثواب|أجر/i)
    expect((data.hadiths as Record<string, unknown>).friday).toBeUndefined()
  })

  it('the Name of the day: the name alone, never saying that reading one name is «إحصاء»', () => {
    for (const l of LANGS) for (const t of [REMINDER_TEXT[l].nameTitle, REMINDER_TEXT[l].nameDay, REMINDER_TEXT[l].nameDayWhen]) expect(t, l).not.toMatch(/إحصاء|أحصى|أحصاها|احصاء|enumerat|memoriz/i)
    const d = ymd('2026-11-19')
    const [r] = remindersOfDay(d, times(d), on({ nameDay: true }), 'ar', 0)
    expect(r.body.split('\n')[0]).toBe('الحميد')
  })

  it('the page reads the approved hadith by its id', () => {
    for (const k of REMINDER_KINDS) expect(REMINDER_HADITHS[k]?.id ?? null).toBe(APPROVED[k].id)
  })
})

describe('settings: off by default, minutes among the offered ones', () => {
  it('all four off; a bad stored value falls back', () => {
    expect(REMINDER_KINDS).toEqual(['friday', 'fastBid', 'fastMonThu', 'nameDay'])
    expect(readExtra(null)).toEqual(EXTRA_DEFAULTS)
    for (const k of REMINDER_KINDS) expect(EXTRA_DEFAULTS[k]).toBe(false)
    expect(readExtra({ friday: 'yes' as unknown as boolean, fridayMin: 7, nameDay: true, nameDayMin: 45 })).toEqual({ ...EXTRA_DEFAULTS, nameDay: true, nameDayMin: 45 })
    expect(EXTRA_MINUTES).toEqual([5, 15, 30, 45, 60])
  })

  it('with all of them off the plan is exactly what it was', () => {
    const now = new Date('2026-10-25T09:00:00Z')
    const before = planAlerts({ place: RIYADH, bells: ALL, ward: true, adhkar: { ...ADHKAR_DEFAULTS, morning: true }, adhkarTexts: TEXTS, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now })
    expect(planAlerts({ place: RIYADH, bells: ALL, ward: true, adhkar: { ...ADHKAR_DEFAULTS, morning: true }, adhkarTexts: TEXTS, extra: EXTRA_DEFAULTS, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', now })).toEqual(before)
  })
})

describe('ids: eighteen kinds within the 32 slots a day (16 before the alerts before the prayers, add-on 0072-add68 §3)', () => {
  it('unique across kinds and days, under 2^31', () => {
    // Then the iqama reminders (add-on 0072-add163 §٣.7), last so no earlier id moves.
    expect(ALL_KINDS).toEqual([...KINDS, 'adhkarMorning', 'adhkarEvening', ...REMINDER_KINDS, ...PRE_KINDS, 'iqFajr', 'iqDhuhr', 'iqAsr', 'iqMaghrib', 'iqIsha', 'occasion', 'wird', 'story', 'suhoor', 'fastSeason'])
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS - 1)
    const ids = new Set<number>()
    for (let k = 0; k < 400; k++) for (const kind of ALL_KINDS) ids.add(alertId({ y: 2026, m: 10, d: 13 + k }, kind))
    expect(ids.size).toBe(400 * ALL_KINDS.length)
    expect(Math.max(...ids)).toBeLessThan(2 ** 31)
  })
})

describe('Friday', () => {
  const now = new Date('2026-10-25T09:00:00Z') // a Sunday in Riyadh
  it('only on Fridays, an hour after sunrise by default, then the chosen minutes', () => {
    const p = plan({ now, extra: on({ friday: true }) })
    expect(p.length).toBeGreaterThanOrEqual(8)
    for (const a of p) {
      expect(a.kind).toBe('friday')
      const d = ymd(dayOf(a.at))
      expect(new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()).toBe(5)
      expect(a.at).toBe(times(d).sunrise.getTime() + 60 * 60_000)
    }
    expect(dayOf(p[0].at)).toBe('2026-10-30')
    const q = plan({ now, extra: on({ friday: true, fridayMin: 15 }) })
    expect(q[0].at).toBe(times(ymd('2026-10-30')).sunrise.getTime() + 15 * 60_000)
  })

  it('its text: our line, then Abu Dawud 1047 in Arabic (add-on 0072-add99 §3), and its page', () => {
    const a = plan({ now, extra: on({ friday: true }) })[0]
    expect(a).toMatchObject({ title: 'يوم الجمعة', url: '/today/reminder/friday' })
    expect(a.body.split('\n')).toEqual(['سورة الكهف، والإكثار من الصلاة على النبي ﷺ', '«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
    const en = plan({ now, lang: 'en', extra: on({ friday: true }) })[0]
    expect(en.body.split('\n')).toEqual(['Surat al-Kahf, and sending much salawat on the Prophet ﷺ', '«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'])
  })
})

describe('al-ayyam al-bid (Umm al-Qura, with the offset)', () => {
  // 13 Jumada al-Ula 1448 is Monday 23 November 2026 in Umm al-Qura (Intl islamic-umalqura).
  it('the engine knows the date', () => {
    expect(hijriParts(new Date(Date.UTC(2026, 10, 23, 12)), 0, 'UTC')).toEqual({ day: 13, month: 6, year: 1448 })
  })

  const now = new Date('2026-11-18T09:00:00Z')
  const evenings = (offset: number) =>
    plan({ now, hijriOffset: offset, extra: on({ fastBid: true }) })
      .filter((a) => a.at < Date.UTC(2026, 11, 1))
      .map((a) => [dayOf(a.at), a.body.split('\n')[0]])

  it('offset 0: the evenings before the 13th, 14th and 15th, after Maghrib by the chosen minutes', () => {
    expect(evenings(0)).toEqual([
      ['2026-11-22', 'غدًا الثالث عشر من الشهر الهجري: يُستحب صيامه'],
      ['2026-11-23', 'غدًا الرابع عشر من الشهر الهجري: يُستحب صيامه'],
      ['2026-11-24', 'غدًا الخامس عشر من الشهر الهجري: يُستحب صيامه'],
    ])
    const a = plan({ now, extra: on({ fastBid: true }) })[0]
    expect(a.at).toBe(times(ymd('2026-11-22')).maghrib.getTime() + 30 * 60_000)
    expect(plan({ now, extra: on({ fastBid: true, fastBidMin: 5 }) })[0].at).toBe(times(ymd('2026-11-22')).maghrib.getTime() + 5 * 60_000)
  })

  it('offset +1: a day earlier; offset −1: a day later', () => {
    expect(evenings(1).map((x) => x[0])).toEqual(['2026-11-21', '2026-11-22', '2026-11-23'])
    expect(evenings(-1).map((x) => x[0])).toEqual(['2026-11-23', '2026-11-24', '2026-11-25'])
  })

  it('none in Ramadan; in Dhu al-Hijjah no reminder to fast the 13th (a day of Tashreeq), only the 14th and 15th', () => {
    // Ramadan 1448: 1 Ramadan is 8 February 2027.
    const r = plan({ now: new Date('2027-02-09T09:00:00Z'), extra: on({ fastBid: true }) }).filter((a) => a.at < Date.UTC(2027, 2, 8))
    expect(r).toEqual([])
    // 13 Dhu al-Hijjah 1448 is 19 May 2027. Its eve, and the eve of the Eid once the server has announced it (never by the
    // calendar: occasions/eid-rule.ts), have the fasting calendar's notice instead (add-on 0072-add156 §2): «لا يُصام», no
    // hadith, the calendar on a tap.
    const eids = { fitr: null, adha: ymd('2027-05-16') }
    const quiet = plan({ now: new Date('2027-05-10T09:00:00Z'), extra: on({ fastBid: true }) }).filter((a) => a.at < Date.UTC(2027, 4, 31))
    expect(quiet.map((a) => dayOf(a.at))).toEqual(['2027-05-18', '2027-05-19', '2027-05-20'])
    const d = plan({ now: new Date('2027-05-10T09:00:00Z'), extra: on({ fastBid: true }), eids }).filter((a) => a.at < Date.UTC(2027, 4, 31))
    expect(d.map((a) => [dayOf(a.at), a.title, a.body, a.url])).toEqual([
      ['2027-05-15', 'تقويم الصيام', 'غدًا عيد الأضحى: لا يُصام', '/today/calendar'],
      ['2027-05-18', 'تقويم الصيام', 'غدًا من أيام التشريق: لا يُصام', '/today/calendar'],
      ['2027-05-19', 'صيام الأيام البيض', d[2].body, reminderPath('fastBid')],
      ['2027-05-20', 'صيام الأيام البيض', d[3].body, reminderPath('fastBid')],
    ])
    expect(d.slice(2).map((a) => a.body.split('\n')[0])).toEqual(['غدًا الرابع عشر من الشهر الهجري: يُستحب صيامه', 'غدًا الخامس عشر من الشهر الهجري: يُستحب صيامه'])
  })

  it('its hadith: Abu Dharr’s words, the grade and takhrij of that narration as the row writes them', () => {
    const lines = hadithLines('fastBid', 'ar', H)
    expect(lines).toEqual([`«${data.hadiths.fastBid.quote.ar}»`, 'حديث أبي ذر حسن · حديث أبي ذر رواه الترمذي والنسائي وأحمد'])
    // The reader's language from HadeethEnc after the Arabic, never in place of it.
    expect(hadithLines('fastBid', 'en', H)).toEqual([`«${data.hadiths.fastBid.quote.ar}»`, `“${data.hadiths.fastBid.quote.en}”`, lines[1]])
    // Malay: HadeethEnc has no Malay row: the Arabic alone.
    expect(hadithLines('fastBid', 'ms', H)).toEqual(lines)
  })
})

describe('Monday and Thursday', () => {
  it('Sunday and Wednesday evenings; one reminder when tomorrow is also one of al-ayyam al-bid', () => {
    const now = new Date('2026-11-18T09:00:00Z') // Wednesday
    const p = plan({ now, extra: on({ fastMonThu: true }) }).filter((a) => a.at < Date.UTC(2026, 11, 1))
    expect(p.map((a) => [dayOf(a.at), a.title, a.body.split('\n')[0]])).toEqual([
      ['2026-11-18', 'صيام الخميس', 'غدًا الخميس: يُستحب صيامه'],
      ['2026-11-22', 'صيام الاثنين', 'غدًا الاثنين: يُستحب صيامه'],
      ['2026-11-25', 'صيام الخميس', 'غدًا الخميس: يُستحب صيامه'],
      ['2026-11-29', 'صيام الاثنين', 'غدًا الاثنين: يُستحب صيامه'],
    ])
    // Monday 23 November is 13 Jumada al-Ula: with both on, that Sunday evening has the White Days' reminder alone.
    const both = plan({ now, extra: on({ fastMonThu: true, fastBid: true }) }).filter((a) => dayOf(a.at) === '2026-11-22')
    expect(both.map((a) => a.kind)).toEqual(['fastBid'])
    expect(fastingFor(ymd('2026-11-22'), 0, { fastBid: true, fastMonThu: true })).toEqual({ bid: 13 })
    expect(fastingFor(ymd('2026-11-22'), 0, { fastBid: false, fastMonThu: true })).toEqual({ monThu: 'mon' })
    // With offset −1 the 13th is Tuesday, so the Monday's own reminder stays.
    expect(fastingFor(ymd('2026-11-22'), -1, { fastBid: true, fastMonThu: true })).toEqual({ monThu: 'mon' })
  })

  it('the days with no voluntary-fast reminder, by the Hijri date: all Ramadan, 1 Shawwal, 10–13 Dhu al-Hijjah', () => {
    for (let d = 1; d <= 30; d++) expect(noVoluntaryFast({ day: d, month: 9 }), `${d} Ramadan`).toBe(true)
    expect(noVoluntaryFast({ day: 1, month: 10 })).toBe(true)
    expect(noVoluntaryFast({ day: 2, month: 10 })).toBe(false)
    for (const d of [10, 11, 12, 13]) expect(noVoluntaryFast({ day: d, month: 12 }), `${d} Dhu al-Hijjah`).toBe(true)
    for (const d of [9, 14, 15]) expect(noVoluntaryFast({ day: d, month: 12 }), `${d} Dhu al-Hijjah`).toBe(false)
    for (const m of [1, 2, 3, 4, 5, 6, 7, 8, 11]) for (const d of [13, 14, 15]) expect(noVoluntaryFast({ day: d, month: m })).toBe(false)
    // A whole Hijri year from 1 Ramadan 1448, every day with both on: no fasting reminder for Ramadan, the Eids or Tashreeq.
    // B16 (add-on 19:10 §8): with the seasons' four on too, and through the planner's own day (remindersOfDay), for the
    // offsets −1, 0 and +1: no voluntary-fast reminder on the evening before any of those days, of any kind.
    const all = on({ fastBid: true, fastMonThu: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })
    // From 20 January 2027 (before the end of Sha'ban 1448) for 380 days (past the end of Sha'ban 1449), every day the
    // fasting calendar marks «لا يُصام» (fastDayYmd: the Eids, Tashreeq, and the 29th and 30th of Sha'ban, the day of
    // doubt and the day before Ramadan) as well as all Ramadan.
    let notDays = 0
    for (const offset of [-1, 0, 1])
      for (let k = 0; k < 380; k++) {
        const day = ymd(new Date(Date.UTC(2027, 0, 20 + k)).toISOString().slice(0, 10))
        const f = fastingFor(day, offset, { fastBid: true, fastMonThu: true })
        const tomorrow = hijriParts(new Date(Date.UTC(day.y, day.m - 1, day.d + 1, 12)), offset, 'UTC')!
        const tomorrowYmd = { y: new Date(Date.UTC(day.y, day.m - 1, day.d + 1)).getUTCFullYear(), m: new Date(Date.UTC(day.y, day.m - 1, day.d + 1)).getUTCMonth() + 1, d: new Date(Date.UTC(day.y, day.m - 1, day.d + 1)).getUTCDate() }
        // (the 30th of Sha'ban may be the first of Ramadan until it is announced: not «لا يُصام», and no call to its fast either;
        // the coordinator, 24 Dec 23:37)
        const not = fastDayYmd(tomorrowYmd, offset)?.kind === 'not' || (tomorrow.month === 8 && tomorrow.day === 30)
        if (!not && !noVoluntaryFast(tomorrow)) continue
        if (not) notDays++
        expect(f, JSON.stringify(tomorrow)).toEqual({})
        expect(seasonFor(day, offset, all), JSON.stringify(tomorrow)).toBeNull()
        const fasting = remindersOfDay(day, times(day), all, 'ar', offset, H).filter((r) => r.kind === 'fastBid' || r.kind === 'fastMonThu' || r.kind === 'fastSeason')
        // only the calendar's notice «غدًا عيد الفطر: لا يُصام» may stand that evening, never a reminder to fast
        for (const r of fasting) expect(r.body, JSON.stringify(tomorrow)).not.toMatch(/يُستحب/)
        expect(fasting.filter((r) => r.kind === 'fastSeason'), JSON.stringify(tomorrow)).toEqual([])
      }
    // the two Eids (1 and 4 days), and Sha'ban's last days twice, under three offsets
    expect(notDays).toBeGreaterThanOrEqual(3 * (1 + 4 + 2))
  })

  it('not on the eve of an Eid day or a day of Tashreeq, nor in Ramadan', () => {
    // 11 Dhu al-Hijjah 1448 (Tashreeq) is Monday 17 May 2027; 1 Shawwal is Tuesday 9 March; Thursday 11 February is in Ramadan.
    expect(fastingFor(ymd('2027-05-16'), 0, { fastBid: false, fastMonThu: true })).toEqual({})
    expect(fastingFor(ymd('2027-02-10'), 0, { fastBid: false, fastMonThu: true })).toEqual({})
    // The Thursday after the Eid of Adha (14 Dhu al-Hijjah, 20 May) is one of al-ayyam al-bid; without it, Monday-Thursday.
    expect(fastingFor(ymd('2027-05-19'), 0, { fastBid: false, fastMonThu: true })).toEqual({ monThu: 'thu' })
    expect(fastingFor(ymd('2027-05-19'), 0, { fastBid: true, fastMonThu: true })).toEqual({ bid: 14 })
  })

  it('its hadith: the first narration of 5908, sahih, at-Tirmidhi', () => {
    expect(hadithLines('fastMonThu', 'ar', H)).toEqual([`«${data.hadiths.fastMonThu.quote.ar}»`, 'صحيح · حديث أبي هريرة الأول رواه الترمذي'])
  })
})

describe('the seasons\' fasting reminders (B16, relay/w1/topics/calendar-premium.md add-on 19:10 §2)', () => {
  // the premium calendar's build: the seasons' switches are read only there (readExtra)
  beforeAll(() => void vi.stubEnv('VITE_POLISH_CALENDAR', 'on'))
  afterAll(() => void vi.unstubAllEnvs())
  const FD = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/fasting-days.json'), 'utf8')) as { reasons: Record<string, { id: string; quote: Record<string, string>; gradeAr: string; attributionAr: string }> }
  const allOn = on({ fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })
  /** Every evening from 20 June 2026, two years, on which a season reminder falls, with its tomorrow's Hijri date. */
  const evenings = (r: ExtraReminders, offset = 0) => {
    const out: { day: string; id: string; reason: string; h: string }[] = []
    for (let k = 0; k < 720; k++) {
      const day = ymd(new Date(Date.UTC(2026, 5, 20 + k)).toISOString().slice(0, 10))
      const s = seasonFor(day, offset, r)
      if (!s) continue
      const h = hijriParts(new Date(Date.UTC(day.y, day.m - 1, day.d + 1, 12)), offset, 'UTC')!
      out.push({ day: `${day.y}-${String(day.m).padStart(2, '0')}-${String(day.d).padStart(2, '0')}`, id: s.id, reason: s.reason, h: `${h.day}/${h.month}/${h.year}` })
    }
    return out
  }
  it('off by default, and readExtra keeps only a true and an offered minute', () => {
    for (const k of SEASON_IDS) expect(EXTRA_DEFAULTS[k]).toBe(false)
    expect(EXTRA_DEFAULTS.fastSeasonMin).toBe(30)
    expect(readExtra({ fastArafah: 'yes' as never, fastAshura: true, fastSeasonMin: 7 })).toMatchObject({ fastArafah: false, fastAshura: true, fastSeasonMin: 30 })
    expect(readExtra({ fastSeasonMin: 45 }).fastSeasonMin).toBe(45)
    // the build without the flag never reads them: a phone that once ran the premium build has nothing hidden ringing
    vi.stubEnv('VITE_POLISH_CALENDAR', '')
    expect(readExtra({ fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })).toMatchObject({ fastArafah: false, fastAshura: false, fastShawwal: false, fastDhulHijjah: false })
    vi.stubEnv('VITE_POLISH_CALENDAR', 'on')
    // nothing planned while all are off: the plan as before
    const now = new Date('2027-05-14T12:00:00+03:00')
    expect(plan({ now, extra: EXTRA_DEFAULTS })).toEqual([])
  })
  it('each on its own evenings: Arafah the 8th of Dhul-Hijjah, Tasu\'a and Ashura the 8th and 9th of Muharram, six of Shawwal the evening after the Eid by the calendar (its own evening once announced), the ten the last of Dhul-Qa\'dah', () => {
    expect(evenings(allOn).map((e) => [e.id, e.reason, e.h])).toEqual([
      ['fastAshura', 'tasua', '9/1/1448'],
      ['fastAshura', 'ashura', '10/1/1448'],
      // not announced, the 2nd of Shawwal may be the Eid: the call is to the 3rd (occasions/eid-rule.ts)
      ['fastShawwal', 'six_shawwal', '3/10/1448'],
      ['fastDhulHijjah', 'dhul_hijjah_ten', '1/12/1448'],
      ['fastArafah', 'arafah', '9/12/1448'],
      ['fastAshura', 'tasua', '9/1/1449'],
      ['fastAshura', 'ashura', '10/1/1449'],
      ['fastShawwal', 'six_shawwal', '3/10/1449'],
      ['fastDhulHijjah', 'dhul_hijjah_ten', '1/12/1449'],
      ['fastArafah', 'arafah', '9/12/1449'],
      ['fastAshura', 'tasua', '9/1/1450'],
      ['fastAshura', 'ashura', '10/1/1450'],
    ])
    // Arafah 1448 is Saturday 15 May 2027, so its evening before is Friday 14 May; the Eid al-Fitr is Tuesday 9 March
    expect(evenings(allOn).find((e) => e.reason === 'arafah')!.day).toBe('2027-05-14')
    expect(evenings(allOn).find((e) => e.reason === 'six_shawwal')!.day).toBe('2027-03-10')
    expect(seasonFor(ymd('2027-03-09'), 0, allOn, { fitr: ymd('2027-03-09'), adha: null })).toEqual({ id: 'fastShawwal', reason: 'six_shawwal' })
    // one switch, its own evenings only
    for (const k of SEASON_IDS) expect(new Set(evenings(on({ [k]: true })).map((e) => e.id))).toEqual(new Set([k]))
    // the offset moves them with the calendar
    expect(evenings(on({ fastArafah: true }), 1)[0].day).toBe('2027-05-13')
  })
  it('its words are the calendar\'s own «غدًا…» line, its evidence the row of data/fasting-days.json as it is', () => {
    const day = ymd('2027-05-14')
    const [r] = remindersOfDay(day, times(day), on({ fastArafah: true }), 'ar', 0, H, SEASON_REMINDER_TEXT)
    expect(r).toMatchObject({ kind: 'fastSeason', title: 'صيام يوم عرفة', url: '/today/calendar' })
    const row = FD.reasons.arafah
    expect(r.body.split('\n')).toEqual(['غدًا يوم عرفة: يُستحب صيامه', `«${row.quote.ar}»`, `${row.gradeAr} · ${row.attributionAr}`])
    expect(r.at).toBe(times(day).maghrib.getTime() + 30 * 60_000)
    for (const reason of Object.values(SEASON_DAYS).flatMap((x) => x.reasons)) {
      const h = FD.reasons[reason]
      expect(seasonHadithLines(reason, 'ar', null)).toEqual([`«${h.quote.ar}»`, `${h.gradeAr} · ${h.attributionAr}`])
      // HadeethEnc's English where the row has it, never a translation of ours
      expect(seasonHadithLines(reason, 'en', null)).toEqual(h.quote.en ? [`«${h.quote.ar}»`, `“${h.quote.en}”`, `${h.gradeAr} · ${h.attributionAr}`] : [`«${h.quote.ar}»`, `${h.gradeAr} · ${h.attributionAr}`])
      expect(['65519', '10603']).not.toContain(h.id)
    }
    // six of Shawwal: «يُستحب صيام ستة أيام منه»; the evening of the Eid, 9 March 2027, once it is announced; not announced,
    // tomorrow may be the Eid itself: silence, and the call the evening after (occasions/eid-rule.ts)
    const eid = ymd('2027-03-09')
    const six = (day: string, eids = NO_EIDS) => remindersOfDay(ymd(day), times(ymd(day)), on({ fastShawwal: true }), 'ar', 0, H, SEASON_REMINDER_TEXT, eids).map((x) => x.body.split('\n')[0])
    expect(six('2027-03-09', { fitr: eid, adha: null })).toEqual(['غدًا من شوال: يُستحب صيام ستة أيام منه'])
    expect(six('2027-03-09')).toEqual([])
    expect(six('2027-03-10')).toEqual(['غدًا من شوال: يُستحب صيام ستة أيام منه'])
    // the 32 languages: a title and the calendar's line in each
    for (const l of BUILT) {
      const [x] = remindersOfDay(day, times(day), on({ fastArafah: true }), l, 0, H, SEASON_REMINDER_TEXT)
      expect(x.title, l).toBeTruthy()
      expect(x.body.split('\n')[0], l).not.toContain('{')
    }
  })
  it('its switch says both evenings it may come on, the Eid’s or the one after, in the 32 languages', () => {
    // «or», in each: outside the Kingdom, and before the Eid is announced, it comes the evening after (the test above)
    const OR: Record<string, string> = {
      ar: ' أو ', en: ' or ', ur: ' یا ', id: ' atau ', ms: ' atau ', tr: ' veya ', fr: ' ou ', es: ' o ', bn: ' বা ', hi: ' या ', am: ' ወይም ', az: ' və ya ', bs: ' ili ', de: ' oder ', fa: ' یا ', ha: ' ko ',
      it: ' o ', ja: 'か', ku: ' یان ', ml: 'യോ ', ps: ' یا ', pt: ' ou ', ru: ' или ', so: ' ama ', sw: ' au ', ta: ' அல்லது ', th: 'หรือ', tl: ' o ', uz: ' ёки ', vi: ' hoặc ', yo: ' tabi ', zh: '或',
    }
    for (const l of BUILT) {
      const f = path.resolve(import.meta.dirname, `../../web/src/i18n/packs/${l}.json`)
      const when: string = fs.existsSync(f)
        ? JSON.parse(fs.readFileSync(f, 'utf8'))['web/src/native/season-reminder-strings.ts#SEASON_REMINDER_TEXT']['when.fastShawwal']
        : (SEASON_REMINDER_TEXT as Record<string, { when: { fastShawwal: string } }>)[l].when.fastShawwal
      // before its minutes: the day it is of
      const day = when.split(/\{(?:n|min)\}/)[0]
      expect(day, l).toContain(OR[l])
      expect(when, l).toMatch(l === 'ar' ? /\{min\}/ : /\{n\}/)
    }
  })
  it('Indonesian names each evening by the day it comes before: «malam 8» there is read as the night that opens the eighth', () => {
    // as its white days' line already did
    expect(REMINDER_TEXT.id.fastBidWhen).toMatch(/^Malam sebelum /)
    for (const k of SEASON_IDS) expect(SEASON_REMINDER_TEXT.id.when[k], k).toMatch(/^Malam sebelum /)
    expect(SEASON_REMINDER_TEXT.id.when.fastArafah).toContain('hari Arafah')
    expect(SEASON_REMINDER_TEXT.id.when.fastAshura).toMatch(/Tasu’a .*malam sebelum Asyura/)
    expect(SEASON_REMINDER_TEXT.id.when.fastShawwal).toContain('2 atau 3 Syawal')
    expect(SEASON_REMINDER_TEXT.id.when.fastDhulHijjah).toContain('1 Zulhijah')
  })
  it('one fasting reminder an evening: a season before the white days and the Monday and Thursday', () => {
    // every season evening with all on: the season's alone, and some of them fall before a Monday or a Thursday
    const both = on({ fastMonThu: true, fastBid: true, fastArafah: true, fastAshura: true, fastShawwal: true, fastDhulHijjah: true })
    let met = 0
    for (const e of evenings(allOn)) {
      const day = ymd(e.day)
      const rs = remindersOfDay(day, times(day), both, 'ar', 0, H, SEASON_REMINDER_TEXT).filter((r) => r.kind === 'fastBid' || r.kind === 'fastMonThu' || r.kind === 'fastSeason')
      expect(rs.map((r) => r.kind), e.day).toEqual(['fastSeason'])
      // without the seasons' words (any caller but B16's planner): no season alert, and still no other that evening
      expect(remindersOfDay(day, times(day), both, 'ar', 0, H).filter((r) => r.kind === 'fastBid' || r.kind === 'fastMonThu' || r.kind === 'fastSeason'), e.day).toEqual([])
      const w = new Date(Date.UTC(day.y, day.m - 1, day.d + 1)).getUTCDay()
      if (w === 1 || w === 4) met++
    }
    expect(met).toBeGreaterThan(0)
  })
  it('its id slot: one a day, after every earlier kind; its sound the reminders\' quiet one', () => {
    expect(ALL_KINDS.at(-1)).toBe('fastSeason')
    expect(ALL_KINDS.length).toBeLessThanOrEqual(DAY_SLOTS - 1)
    const now = new Date('2027-05-14T12:00:00+03:00')
    // not the base plan's (bells.ts): the calendar's new alerts, in the room the adhan leaves (calendar-plan.ts)
    expect(plan({ now, extra: on({ fastArafah: true }), days: 3 })).toEqual([])
    const p = planWithCalendar({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', adhkarTexts: TEXTS, reminderHadiths: H, now, extra: on({ fastArafah: true }) }, {})
    expect(p.map((a) => [a.kind, a.id])).toEqual([['fastSeason', alertId(ymd('2027-05-14'), 'fastSeason')]])
    // the reminders' quiet sound, as Friday's, never the prayer's (the adhan when chosen)
    for (const choice of ['calm', 'adhan:afasy'] as const) {
      const ctx = { choice, ready: {} } as never
      expect(toNotification(p[0], false, 'ios', ctx).sound, choice).toBe(toNotification({ ...p[0], kind: 'friday' }, false, 'ios', ctx).sound)
    }
  })
})

describe('«هو الله»', () => {
  it('the names file’s rotation, by the Riyadh date: the same list and epoch', () => {
    expect(data.names.epoch).toBe(namesDaily.epoch)
    expect(data.names.list).toEqual(namesDaily.entries.map((e) => e.name))
    expect(nameOfRiyadhDay('2026-10-22')).toBe(namesDaily.entries[0].name)
    expect(nameOfRiyadhDay('2026-10-23')).toBe(namesDaily.entries[1].name)
    expect(nameOfRiyadhDay('2026-10-21')).toBe(namesDaily.entries[namesDaily.entries.length - 1].name)
  })

  it('every morning after sunrise, the day’s name, the hadith of the ninety-nine names', () => {
    const now = new Date('2026-10-25T09:00:00Z')
    const p = plan({ now, extra: on({ nameDay: true }) })
    expect(p).toHaveLength(PLAN_DAYS - 1)
    for (const a of p) {
      expect(a.at).toBe(times(ymd(dayOf(a.at))).sunrise.getTime() + 30 * 60_000)
      expect(a.body.split('\n')[0]).toBe(nameOfRiyadhDay(riyadhDay(a.at)))
    }
    expect(p[0]).toMatchObject({ title: 'هو الله', url: '/today/reminder/nameDay' })
    expect(p[0].body.split('\n').slice(1)).toEqual([`«${data.hadiths.nameDay.quote.ar}»`, 'صحيح · متفق عليه'])
  })
})

describe('the 64 (iOS), shared with everything', () => {
  const now = new Date('2026-11-18T09:00:00Z')
  const allOn = on({ friday: true, fastBid: true, fastMonThu: true, nameDay: true })
  it('everything on: 64, in time order, after now, unique ids; the days planned follow what is on', () => {
    const p = plan({ now, bells: ALL, ward: true, adhkar: { ...ADHKAR_DEFAULTS, morning: true, evening: true }, extra: allOn })
    expect(p).toHaveLength(IOS_PENDING_LIMIT)
    expect(new Set(p.map((a) => a.id)).size).toBe(64)
    for (let i = 1; i < p.length; i++) expect(p[i].at).toBeGreaterThanOrEqual(p[i - 1].at)
    expect(p.every((a) => a.at > now.getTime())).toBe(true)
    // Nine a day and the name: the bells of seven days to the hour (a part of the eighth date, prayers-first-1225), the
    // others six days and a little; the Friday, a Monday-Thursday eve and the eve of the 13th inside them.
    const days = new Set(p.map((a) => dayOf(a.at)))
    const others = p.filter((a) => !ALL.includes(a.kind))
    expect(new Set(others.map((a) => dayOf(a.at))).size).toBeLessThanOrEqual(7)
    expect(days.size).toBeLessThanOrEqual(8)
    expect(Math.max(...p.map((a) => a.at)) - now.getTime()).toBeLessThanOrEqual(7 * 86_400_000)
    for (const k of ['friday', 'fastBid', 'fastMonThu', 'nameDay']) expect(p.some((a) => a.kind === k), k).toBe(true)
    // The bells alone reach further (nine days): the reminders take their share of the 64.
    const bells = plan({ now, bells: ALL, ward: true })
    expect(new Set(bells.map((a) => dayOf(a.at))).size).toBeGreaterThan(days.size)
  })

  it('combinations: one bell and the reminders; the reminders alone reach the plan’s 60 days', () => {
    const p = plan({ now, bells: ['fajr'], extra: on({ friday: true, fastBid: true }) })
    // 60 Fajrs, 8 Fridays and 6 eves would be 74: the 64 come first, so the plan stops a week short of 60 days.
    expect(p).toHaveLength(64)
    expect(p.filter((a) => a.kind === 'fastBid').map((a) => dayOf(a.at))).toEqual(['2026-11-22', '2026-11-23', '2026-11-24', '2026-12-21', '2026-12-22', '2026-12-23'])
    expect(p.filter((a) => a.kind === 'friday').length).toBeGreaterThanOrEqual(7)
    const alone = plan({ now, extra: on({ fastBid: true, fastMonThu: true, friday: true }) })
    const last = Math.max(...alone.map((a) => a.at))
    expect(last - now.getTime()).toBeGreaterThan(55 * 86_400_000)
    expect(last - now.getTime()).toBeLessThan(PLAN_DAYS * 86_400_000)
    // The name every morning and all the bells: 64, never more.
    expect(plan({ now, bells: ALL, ward: true, extra: on({ nameDay: true }) })).toHaveLength(64)
  })

  it('rings with the adhkar reminders’ sound; a tap asks for the permission only when one is turned on', async () => {
    const a = plan({ now, extra: on({ friday: true }) })[0]
    expect(toNotification(a, false, 'ios', { choice: 'calm', ready: {} })).toMatchObject({ sound: 'muslim-calm.caf', extra: { url: '/today/reminder/friday', kind: 'friday' } })
    const st = { display: 'prompt' as string, asked: 0, pending: [] as { id: number }[] }
    const api = {
      checkPermissions: async () => ({ display: st.display }),
      requestPermissions: async () => (st.asked++, (st.display = 'granted'), { display: st.display }),
      getPending: async () => ({ notifications: st.pending }),
      cancel: async () => void (st.pending = []),
      schedule: async ({ notifications }: { notifications: { id: number }[] }) => ((st.pending = notifications.slice(0, 64)), { notifications }),
      checkExactNotificationSetting: async () => ({ exact_alarm: 'denied' }),
    } as unknown as NotifyApi
    const ctx: AlertContext = { place: { ...RIYADH, source: 'city' }, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', platform: 'ios', adhkarTexts: TEXTS, hijriOffset: 0 }
    // A reschedule never asks.
    expect(await reschedule(api, { bells: [], ward: false, extra: on({ nameDay: true }) }, ctx)).toBe(0)
    expect(st.asked).toBe(0)
    expect(await applyLocal(api, { bells: [], ward: false, extra: on({ nameDay: true }) }, ctx, () => undefined)).toBe('ok')
    expect(st.asked).toBe(1)
    expect(st.pending.length).toBeGreaterThan(50)
    expect(await applyLocal(api, { bells: [], ward: false, extra: EXTRA_DEFAULTS }, ctx, () => undefined)).toBe('ok')
    expect(st.pending).toEqual([])
    expect(st.asked).toBe(1)
  })
})

describe('the words: ten languages, our tone', () => {
  it('every language has every text; no exclamation; the Arabic has no Latin letters', () => {
    const keys = Object.keys(REMINDER_TEXT.ar)
    for (const l of LANGS) {
      expect(Object.keys(REMINDER_TEXT[l]).sort(), l).toEqual([...keys].sort())
      const all = JSON.stringify(REMINDER_TEXT[l])
      expect(all, l).not.toMatch(/[!！¡]/)
      for (const k of ['fridayWhen', 'fastBidWhen', 'fastMonThuWhen', 'nameDayWhen'] as const) expect(REMINDER_TEXT[l][k].replace('{min}', '{n}'), `${l} ${k}`).toContain('{n}')
    }
    const values = (o: object): string[] => Object.values(o).flatMap((v) => (typeof v === 'string' ? [v] : values(v)))
    for (const v of values(REMINDER_TEXT.ar)) expect(v.replaceAll('{n}', '').replaceAll('{min}', ''), v).not.toMatch(/[A-Za-z]/)
  })

  it('every reminder in every language: the Arabic quote always, the grade line last, the page by its kind', () => {
    for (const l of LANGS)
      for (const k of REMINDER_KINDS) {
        const lines = hadithLines(k, l, H)
        if (!H[k]) {
          // Friday: no HadeethEnc hadith (add-on 0072-add87); its sunnah.com evidence in Arabic (add-on 0072-add99 §3).
          expect(lines, k).toEqual(k === 'friday' ? ['«فَأَكْثِرُوا عَلَىَّ مِنَ الصَّلاَةِ فِيهِ»', 'صحيح (الألباني) · سنن أبي داود ١٠٤٧'] : [])
          continue
        }
        expect(lines[0]).toBe(`«${H[k]!.quote.ar}»`)
        expect(lines.at(-1)).toBe(`${H[k]!.gradeAr} · ${H[k]!.attributionAr}`)
        expect(lines).toHaveLength(l !== 'ar' && H[k]!.quote[l] ? 3 : 2)
      }
    for (const k of REMINDER_KINDS) expect(parseRoute(reminderPath(k))).toEqual({ view: 'today', tool: 'reminder' })
  })

  it('the page’s hadiths go into the app’s offline copy, the three approved and only they', () => {
    const ids = toolHadithIds()
    expect(reminderHadithIds()).toEqual(['10108', '5908', '64673'])
    for (const id of reminderHadithIds()) expect(ids).toContain(id)
    expect(ids).not.toContain('10603')
    // 65519 (Muslim: «أيام التشريق…») is no reminder's evidence still; it is on the Eid al-Adha's own page, with 5401 (the
    // council, 24 December 2026, item 7: native/occasions.ts EID_PAGES), so in the offline copy
    expect(reminderHadithIds()).not.toContain('65519')
    expect(ids).toContain('65519')
    // Off, none (the source given empty).
    expect(reminderHadithIds({})).toEqual([])
  })
})

// The hadiths against HadeethEnc's own rows (data/processed is outside git: skipped where it is absent).
const JSONL = path.join(ROOT, 'data/processed/hadith.jsonl')
const GRADES = path.join(ROOT, 'data/processed/hadith_grades.json')
describe.skipIf(!fs.existsSync(JSONL))('the hadiths, letter for letter as in HadeethEnc', () => {
  it('quotes are verbatim parts of the text; grade and takhrij verbatim parts of the Arabic row; sahih or hasan; every translation quoted', () => {
    const want = new Set(Object.values(data.hadiths).map((h) => h.id))
    const rows = new Map<string, { hadeeth: string; grade: string; attribution: string; version: string }>()
    for (const line of hadithLinesOf(want)) {
      if (!line) continue
      const m = /"id":"(\d+)"/.exec(line)
      if (!m || !want.has(m[1])) continue
      const r = JSON.parse(line) as { id: string; lang: string; hadeeth: string; grade: string; attribution: string; version: string }
      rows.set(`${r.id}|${r.lang}`, r)
    }
    const classes = new Map((JSON.parse(fs.readFileSync(GRADES, 'utf8')) as { grade: string; class: string }[]).map((g) => [g.grade, g.class]))
    for (const [k, h] of Object.entries(data.hadiths)) {
      const ar = rows.get(`${h.id}|ar`)!
      expect(ar, k).toBeTruthy()
      expect(['sahih', 'hasan'], `${k} ${ar.grade}`).toContain(classes.get(ar.grade))
      expect(ar.grade, k).toContain(h.gradeAr)
      expect(ar.attribution, k).toContain(h.attributionAr)
      expect(ar.version).toBe(h.version)
      for (const [l, q] of Object.entries(h.quote as Record<string, string>)) expect(rows.get(`${h.id}|${l}`)?.hadeeth ?? '', `${k} ${l}`).toContain(q)
      const translated = BUILT.filter((l) => l !== 'ar' && rows.has(`${h.id}|${l}`))
      expect([...h.translated].sort(), k).toEqual([...translated].sort())
      for (const l of translated) expect(Object.keys(h.quote), `${k} ${l}`).toContain(l)
    }
  })
})

describe('the planner’s day: what remindersOfDay gives for one day', () => {
  it('a Friday that is also the eve of the 13th: both, each at its own time', () => {
    // Friday 18 June 2027 is 13 Muharram 1449; the eve of the 14th is that Friday evening.
    const d = ymd('2027-06-18')
    const r = remindersOfDay(d, times(d), on({ friday: true, fastBid: true }), 'ar', 0, H)
    expect(r.map((x) => x.kind)).toEqual(['friday', 'fastBid'])
    expect(r[1].body.split('\n')[0]).toBe('غدًا الرابع عشر من الشهر الهجري: يُستحب صيامه')
  })
})

// The review page's texts (relay/w1/0072-reminders/review.html): every reminder's exact title and body in the ten
// languages, as the planner gives them, written where REMINDER_REVIEW says (nothing is written otherwise).
describe.skipIf(!process.env.REMINDER_REVIEW)('review texts', () => {
  it('writes them', () => {
    const out: Record<string, Record<string, { title: string; body: string; url: string; when: string }[]>> = {}
    const days: [string, Partial<ExtraReminders>][] = [
      ['2026-11-20', { friday: true }],
      ['2026-11-22', { fastBid: true }],
      ['2026-11-23', { fastBid: true }],
      ['2026-11-24', { fastBid: true }],
      ['2026-11-29', { fastMonThu: true }],
      ['2026-11-25', { fastMonThu: true }],
      ['2026-11-19', { nameDay: true }],
    ]
    for (const l of LANGS) {
      out[l] = {}
      for (const [d, p] of days) {
        const day = ymd(d)
        for (const r of remindersOfDay(day, times(day), on(p), l, 0, H)) {
          const key = r.kind === 'fastMonThu' ? (r.title === REMINDER_TEXT[l].monTitle ? 'fastMon' : 'fastThu') : r.kind
          ;(out[l][key] ??= []).push({ title: r.title, body: r.body, url: r.url, when: d })
        }
      }
      out[l].settings = [{ title: '', body: JSON.stringify(REMINDER_TEXT[l]), url: '', when: '' }]
    }
    fs.writeFileSync(process.env.REMINDER_REVIEW!, JSON.stringify(out, null, 1))
  })
})

describe('Android shows a reminder whole when it is opened, its hadith with its grade and source (the review of 27 Dec, finding 4)', () => {
  const year = (lang: string) =>
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap((m) =>
      planAlerts({ place: RIYADH, bells: ALL, ward: true, method: 'UmmAlQura', asr: 'shafi', lang, adhkarTexts: TEXTS, adhkar: { ...ADHKAR_DEFAULTS, morning: true, evening: true }, extra: on({ friday: true, fastBid: true, fastMonThu: true, nameDay: true }), now: new Date(Date.UTC(2027, m, 8, 9)) }),
    )
  it('every text past its one line is given again as the text it opens to, in every language; a short one, and the iPhone’s, are as they were', async () => {
    const { ONE_LINE } = await import('../../web/src/native/android/notify-android')
    let long = 0
    for (const lang of BUILT) {
      for (const a of year(lang)) {
        const n = toNotification(a, false, 'android') as { body: string; largeBody?: string }
        const cut = a.body.length > ONE_LINE || a.body.includes('\n')
        expect(n.largeBody, `${lang} ${a.kind}`).toBe(cut ? a.body : undefined)
        expect(n.body).toBe(a.body)
        if (cut) long++
        expect('largeBody' in toNotification(a, false, 'ios'), `${lang} ${a.kind}`).toBe(false)
      }
    }
    // the fasting days' own texts, of several lines, are among them
    expect(long).toBeGreaterThan(BUILT.length * 100)
    const ar = year('ar').filter((a) => a.kind === 'fastMonThu' || a.kind === 'fastBid')
    expect(ar.some((a) => a.body.split('\n').length > 2)).toBe(REMINDER_VIRTUE)
  })
  it('the plugin opens a notification to its largeBody (BigTextStyle) and to nothing without it', () => {
    const kt = (f: string) => fs.readFileSync(path.join(ROOT, `web/node_modules/@capacitor/local-notifications/android/src/main/kotlin/com/capacitorjs/plugins/localnotifications/${f}`), 'utf8')
    expect(kt('LocalNotification.kt')).toContain('n.largeBody = jsonObject.getString("largeBody")')
    expect(kt('LocalNotificationManager.kt')).toMatch(/if \(localNotification\.largeBody != null\) \{\s*mBuilder\.setStyle\(\s*NotificationCompat\.BigTextStyle\(\)\s*\.bigText\(localNotification\.largeBody\)/)
  })
})
