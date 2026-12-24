// Item ب10 of release 1.3 (add-on 0072-add160 §ب10): one adhkar page with «أذكار المواقف» as its tab «المواقف», and the
// gentle calendar reminders (web/src/native/occasions.ts).
//   1. each season's hadith: in our HadeethEnc copy, graded «صحيح», agreed upon or al-Bukhari's or Muslim's as the table
//      says, and the calendar's own hadith for that day (data/calendar-events.json, data/fasting-days.json);
//   2. the dates: each reminder on the evening before its season in 1448 and 1449, by Umm al-Qura with the user's
//      offset, at 20:00 of the place; never planned while the switch is off (its default) or the season is turned off;
//   3. the words: one line in every language, no exclamation, and the key stored on the device;
//   4. the old addresses of «أذكار المواقف» point to the adhkar page's tab.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANG_REGISTRY } from '../../shared/langs'
import calendar from '../../data/calendar-events.json'
import fasting from '../../data/fasting-days.json'
import { HAS_HADITH, hadithLinesOf } from './hadith-data'
import { planAlerts, type PlanInput } from '../../web/src/native/bells'
import { anyOccasionOn, atHourIn, OCCASION_DEFAULTS, OCCASION_HOUR, OCCASION_IDS, occasionHadithIds, occasionOnEvening, OCCASIONS, readOccasions, type OccasionId } from '../../web/src/native/occasions'
import { OCCASION_TEXT } from '../../web/src/native/occasion-strings'
import { eidsOf } from '../../web/src/occasions/eid-rule'
import { mawaqifTabPath } from '../../web/src/v2/daily/mawaqif/mawaqif-tab'
import { parseRoute } from '../../web/src/quran/route'
import { toolHadithIds } from '../../web/scripts/native-offline-gen'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

describe('1. each season by a sahih hadith of al-Bukhari or Muslim, from our copy', () => {
  it.skipIf(!HAS_HADITH)('its ids are in data/processed/hadith.jsonl, «صحيح», and the attribution says who narrated it', () => {
    const rows = new Map<string, { grade: string; attribution: string; hadeeth: string }>()
    for (const l of hadithLinesOf(occasionHadithIds())) {
      const r = JSON.parse(l)
      if (r.lang === 'ar') rows.set(r.id, r)
    }
    for (const o of OCCASIONS) {
      expect(o.hadiths.length, o.id).toBeGreaterThan(0)
      for (const h of o.hadiths) {
        const r = rows.get(h.id)
        expect(r, `${o.id} ${h.id}`).toBeDefined()
        expect(r!.grade, `${o.id} ${h.id}`).toBe('صحيح')
        const rule = { agreed: /^متفق عليه/, bukhari: /رواه البخاري/, muslim: /رواه مسلم/ }[h.source]
        expect(r!.attribution, `${o.id} ${h.id}`).toMatch(rule)
      }
      // The agreed upon first where a season has one.
      const agreed = o.hadiths.findIndex((h) => h.source === 'agreed')
      expect(agreed === -1 || agreed === 0, o.id).toBe(true)
    }
  })

  it('the calendar shows the same hadith for that day, and the fasting calendar where it marks it', () => {
    const cal = new Map(calendar.events.map((e) => [e.key, e.hadith_id]))
    const fast = fasting.reasons as Record<string, { id: string }>
    for (const o of OCCASIONS) {
      const ids = o.hadiths.map((h) => h.id)
      expect(ids, o.id).toContain(cal.get(o.calendar))
      if (o.fast) expect(ids, o.id).toContain(fast[o.fast].id)
    }
    // The last ten also by the calendar's odd nights (4540, agreed upon).
    expect(OCCASIONS.find((o) => o.id === 'lastTen')!.hadiths.map((h) => h.id)).toContain(cal.get('odd_nights'))
  })

  it('the white days and Monday and Thursday are not here: they have their own reminders (add-on 0072-add30 §5)', () => {
    expect(OCCASION_IDS).toEqual(['ramadan', 'lastTen', 'shawwal', 'dhulHijjah', 'arafah', 'tasua', 'ashura'])
    for (const o of OCCASIONS) expect(['white_days', 'mon_thu']).not.toContain(o.calendar)
  })

  it('the pages read their hadiths by id, so they go into the app’s offline copy', () => {
    const ids = toolHadithIds()
    for (const id of occasionHadithIds()) expect(ids).toContain(id)
  })
})

// Riyadh, as the other reminders' tests.
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
const ON = { on: true, off: [] as OccasionId[] }
const plan = (p: Partial<PlanInput> & { now: Date }) => planAlerts({ place: RIYADH, bells: [], ward: false, method: 'UmmAlQura', asr: 'shafi', lang: 'ar', ...p })
const ymd = (s: string) => ({ y: Number(s.slice(0, 4)), m: Number(s.slice(5, 7)), d: Number(s.slice(8, 10)) })

/** The evening of each season in 1448 and 1449 (Umm al-Qura, as Intl gives it): the civil day before its first day. */
const EVENINGS: [OccasionId, string, string][] = [
  // 1448
  ['tasua', '2026-06-23', '9 Muharram 1448 on 24 June 2026'],
  ['ashura', '2026-06-24', '10 Muharram 1448 on 25 June 2026'],
  ['ramadan', '2027-02-07', '1 Ramadan 1448 on 8 February 2027'],
  ['lastTen', '2027-02-27', '21 Ramadan 1448 on 28 February 2027'],
  // not announced (24 Dec 2026): an evening later than 2 Shawwal's, since the Eid itself may be the day after its computed one
  ['shawwal', '2027-03-10', '3 Shawwal 1448 on 11 March 2027'],
  ['dhulHijjah', '2027-05-06', '1 Dhul-Hijjah 1448 on 7 May 2027'],
  ['arafah', '2027-05-14', '9 Dhul-Hijjah 1448 on 15 May 2027'],
  // 1449
  ['tasua', '2027-06-13', '9 Muharram 1449 on 14 June 2027'],
  ['ashura', '2027-06-14', '10 Muharram 1449 on 15 June 2027'],
  ['ramadan', '2028-01-27', '1 Ramadan 1449 on 28 January 2028'],
  ['lastTen', '2028-02-16', '21 Ramadan 1449 on 17 February 2028'],
  ['shawwal', '2028-02-27', '3 Shawwal 1449 on 28 February 2028'],
  ['dhulHijjah', '2028-04-25', '1 Dhul-Hijjah 1449 on 26 April 2028'],
  ['arafah', '2028-05-03', '9 Dhul-Hijjah 1449 on 4 May 2028'],
]

describe('2. the dates: the evening before, by the calendar and its offset, at the fixed hour', () => {
  it('each season of 1448 and 1449 on its evening, and no other evening of those years', () => {
    const want = new Map(EVENINGS.map(([id, d]) => [d, id]))
    for (let t = Date.UTC(2026, 5, 1); t < Date.UTC(2028, 4, 31); t += 86_400_000) {
      const d = new Date(t).toISOString().slice(0, 10)
      expect(occasionOnEvening(ymd(d), 0)?.id ?? null, d).toBe(want.get(d) ?? null)
    }
  })

  it('the Eid announced by the server: the six of Shawwal are called to on its own evening, for the day after it, and never sooner', () => {
    for (const eid of ['2027-03-08', '2027-03-09', '2027-03-10']) {
      const eids = eidsOf({ offset: 0, occasions: { eidFitr: { on: true, date: eid } } as never }, ['Asia/Riyadh'])
      const said = [6, 7, 8, 9, 10, 11, 12].map((d) => `2027-03-${String(d).padStart(2, '0')}`).filter((d) => occasionOnEvening(ymd(d), 0, eids)?.id === 'shawwal')
      expect(said, eid).toEqual([eid])
    }
  })

  it('the user’s offset moves them as it moves the calendar: +1 a day earlier, −1 a day later', () => {
    expect(occasionOnEvening(ymd('2027-05-13'), 1)?.id).toBe('arafah')
    expect(occasionOnEvening(ymd('2027-05-15'), -1)?.id).toBe('arafah')
    expect(occasionOnEvening(ymd('2027-05-14'), 1)?.id).toBeUndefined()
  })

  it('planned at 20:00 of the place, with its line, opening its page; one an evening', () => {
    const p = plan({ now: new Date('2027-05-14T10:00:00+03:00'), occasions: ON, days: 3 })
    expect(p).toHaveLength(1)
    expect(p[0]).toMatchObject({ kind: 'occasion', title: 'يوم عرفة', body: 'غدًا يوم عرفة بحسب التقويم', url: '/today/reminder/arafah' })
    expect(new Date(p[0].at).toISOString()).toBe('2027-05-14T17:00:00.000Z')
    // the place's own hour in summer and winter time (London in June and January; New York in February)
    expect(new Date(atHourIn(ymd('2027-06-13'), OCCASION_HOUR, 'Europe/London')).toISOString()).toBe('2027-06-13T19:00:00.000Z')
    expect(new Date(atHourIn(ymd('2028-01-27'), OCCASION_HOUR, 'Europe/London')).toISOString()).toBe('2028-01-27T20:00:00.000Z')
    expect(new Date(atHourIn(ymd('2027-02-07'), OCCASION_HOUR, 'America/New_York')).toISOString()).toBe('2027-02-08T01:00:00.000Z')
  })

  it('off by default: nothing planned until the switch is on; a season turned off is not planned', () => {
    expect(OCCASION_DEFAULTS).toEqual({ on: false, off: [] })
    expect(readOccasions(null)).toEqual({ on: false, off: [] })
    expect(readOccasions({ on: 'yes' as unknown as boolean, off: ['arafah', 'nope' as OccasionId] })).toEqual({ on: false, off: ['arafah'] })
    expect(anyOccasionOn(undefined)).toBe(false)
    const now = new Date('2027-05-14T10:00:00+03:00')
    expect(plan({ now, days: 3 })).toEqual([])
    expect(plan({ now, days: 3, occasions: OCCASION_DEFAULTS })).toEqual([])
    expect(plan({ now, days: 3, occasions: { on: true, off: ['arafah'] } })).toEqual([])
    expect(plan({ now, days: 3, occasions: { on: false, off: [] } })).toEqual([])
  })

  it('in the reader’s language; the 64 shared with the other alerts', () => {
    const now = new Date('2027-06-12T10:00:00+03:00')
    const en = plan({ now, occasions: ON, lang: 'en', days: 4 })
    expect(en.map((a) => [a.title, a.body])).toEqual([
      ['Tasu‘a', 'Tomorrow is Tasu‘a, the ninth of Muharram, by the calendar'],
      ['‘Ashura', 'Tomorrow is ‘Ashura, the tenth of Muharram, by the calendar'],
    ])
    const all = plan({ now, occasions: ON, bells: ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'], ward: true })
    expect(all.length).toBeLessThanOrEqual(64)
    expect(all.filter((a) => a.kind === 'occasion')).toHaveLength(2)
  })
})

describe('3. the words and the storage', () => {
  it('a line for each season in every language, no exclamation; the switch and its hint with {t}', () => {
    for (const { code } of LANG_REGISTRY) {
      const t = (OCCASION_TEXT as Record<string, (typeof OCCASION_TEXT)['ar']>)[code]
      expect(t, code).toBeDefined()
      expect(t.hint, code).toContain('{t}')
      for (const id of OCCASION_IDS) {
        expect(t.line[id], `${code} ${id}`).toBeTruthy()
        expect(t.line[id], `${code} ${id}`).not.toMatch(/[!！¡]/)
      }
    }
    // each later language has its own words in its pack (not English's)
    for (const { code, strings } of LANG_REGISTRY) {
      if (strings !== 'pack') continue
      const pack = JSON.parse(read(`web/src/i18n/packs/${code}.json`))
      const tab = pack['web/src/native/occasion-strings.ts#OCCASION_TEXT']
      expect(Object.keys(tab ?? {}).sort(), code).toEqual(['hint', 'others', 'title', ...OCCASION_IDS.map((id) => `line.${id}`)].sort())
    }
  })

  it('one key on the device, in the storage README', () => {
    expect(read('web/src/native/alert-prefs.ts')).toContain("'muslim.occasions.v1'")
    // the relay folder is the windows' own, outside git: checked where it is there
    if (fs.existsSync(path.join(ROOT, 'relay/w1/0072-storage/README.md'))) expect(read('relay/w1/0072-storage/README.md')).toContain('`muslim.occasions.v1`')
  })
})

describe('4. one adhkar page: the old addresses of «أذكار المواقف» open its tab', () => {
  it('the grid’s address and /mawaqif/auto in a browser go to /today/adhkar?part=mawaqif, the query kept', () => {
    expect(mawaqifTabPath('')).toBe('/today/adhkar?part=mawaqif')
    expect(mawaqifTabPath('?lang=en')).toBe('/today/adhkar?lang=en&part=mawaqif')
    expect(mawaqifTabPath('?lang=fr&step=dua&part=x')).toBe('/today/adhkar?lang=fr&part=mawaqif')
    expect(parseRoute('/today/adhkar')).toEqual({ view: 'tools', tool: 'adhkar' })
    // a situation keeps its own page (widgets, Siri, NFC, the offline search): imuslim://mawaqif/<situation>
    expect(parseRoute('/mawaqif/travel')).toEqual({ view: 'today', tool: 'mawaqif' })
    expect(parseRoute('/mawaqif')).toEqual({ view: 'today', tool: 'mawaqif' })
    // the season's page shares the reminders' address
    for (const id of OCCASION_IDS) expect(parseRoute(`/today/reminder/${id}`)).toEqual({ view: 'today', tool: 'reminder' })
  })

  it('the adhkar page carries the tab, and the old grid redirects to it', () => {
    const adhkar = read('web/src/v2/daily/adhkar/Adhkar.tsx')
    expect(adhkar).toContain('<MawaqifTiles />')
    expect(adhkar).toMatch(/asked === MAWAQIF_TAB/)
    const mq = read('web/src/v2/daily/mawaqif/Mawaqif.tsx')
    expect(mq).toContain("r?.page === 'grid' || (r?.page === 'auto' && !isNative())")
    expect(mq).toContain('mawaqifTabPath(location.search)')
  })
})
