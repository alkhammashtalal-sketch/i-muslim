// «سنة بلا تحديث» (relay/w1/topics/final-review-1224.md أ2): the app as it ships, with no update, from 24 December 2026
// to a week past the end of 1449 (30 May 2028), every day of it. Ramadan 1448 and the whole of 1449 are entered and
// left, no Eid is named until the server says it (and none is dressed: they stay off in this build), and nothing chosen by the day runs out:
// the ayah, the hadith, the qudsi hadith, the saying, the name, the ayah's occasion, in every language that offers it.
import fs from 'node:fs'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import calendar from '../../data/calendar-events.json'
import names from '../../data/names-daily.json'
import { hijriParts } from '../../web/src/daily/hijri'
import { dayTimes, type LatLng, type Ymd } from '../../web/src/daily/prayer'
import { nameOfRiyadhDay } from '../../web/src/native/reminders'
import { ASBAB_AYAT, nameCardOfDay } from '../../web/src/native/story-notif'
import type { Eids } from '../../web/src/occasions/eid-rule'
import { activeKeys, FORBIDDEN, occasionsAt } from '../../web/src/occasions/engine'
import { DAILY_AYAT, dailyAyah } from '../../web/src/v2/home/daily-ayah'
import { nextOccasion } from '../../web/src/v2/home/occasions'
import { bundledQudsi } from '../../web/src/v2/home/qudsi/bundle'
import { bundledToday } from '../../web/src/v2/hadith/day-bundle'
import { hijriOf, ramadanOf, ramadanState } from '../../web/src/v2/daily/ramadan/ramadan-model'
import { SALAF_CARDS, salafOfDay } from '../../web/src/v2/daily/salaf/salaf-model'
import dayLangs from '../src/config/hadith-day-langs.json'
import { daySeq, daySeqIn, daySeqsIn } from '../src/hadith'
import { NAMES_COUNT } from '../src/names-day'

const ROOT = path.resolve(import.meta.dirname, '../..')
const DAY = 86_400_000
const FROM = Date.UTC(2026, 11, 24, 9) // noon in Riyadh
const DAYS = 531
const instants = Array.from({ length: DAYS }, (_, i) => FROM + i * DAY)
const ymd = (t: number): Ymd => ({ y: new Date(t).getUTCFullYear(), m: new Date(t).getUTCMonth() + 1, d: new Date(t).getUTCDate() })
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const RIYADH = { lat: 24.7136, lng: 46.6753, timeZone: 'Asia/Riyadh' }
/** The whole of 1449, by the calendar. */
const year1449 = instants.filter((t) => hijriOf(ymd(t))?.year === 1449)

describe('the calendar', () => {
  it('has a Hijri date every day, one after the other, and the whole of 1449', () => {
    let last = hijriOf(ymd(FROM - DAY))!
    for (const t of instants) {
      const h = hijriOf(ymd(t))!
      const next = h.day === last.day + 1 && h.month === last.month && h.year === last.year
      const newMonth = h.day === 1 && last.day >= 29 && (h.month === last.month + 1 || (h.month === 1 && last.month === 12 && h.year === last.year + 1))
      expect(next || newMonth, iso(t)).toBe(true)
      last = h
    }
    expect(year1449.length === 354 || year1449.length === 355).toBe(true)
    expect(last.year).toBe(1450)
  })

  it('Ramadan 1448, then 1449, then 1450 are found by themselves, 29 or 30 days each', () => {
    const seen = new Set<number>()
    for (const t of instants) {
      const r = ramadanOf(ymd(t))!
      expect([29, 30]).toContain(r.days.length)
      seen.add(r.year)
    }
    expect([...seen]).toEqual([1448, 1449, 1450])
    // the page's phases over 1449: none, the countdown in Sha'ban, the month, none
    const phases = year1449.map((t) => ramadanState(ymd(t))!.phase)
    expect(phases.filter((p, i) => p !== phases[i - 1])).toEqual(['before', 'shaban', 'ramadan', 'before'])
  })
})

describe('the occasions, by the clock of Riyadh', () => {
  const kept = new Map<string, { fajr: number; maghrib: number }>()
  const times = (day: Ymd) => {
    const k = `${day.y}-${day.m}-${day.d}`
    let t = kept.get(k)
    if (!t) {
      const x = dayTimes(RIYADH, day)
      kept.set(k, (t = { fajr: x.fajr.getTime(), maghrib: x.maghrib.getTime() }))
    }
    return t
  }
  const at = (now: number) => activeKeys(occasionsAt({ now: new Date(now), timeZone: 'Asia/Riyadh', offset: 0, config: {}, times })).join('+')

  it('Ramadan 1449 enters at its eve’s Maghrib and leaves at its last Maghrib, the last ten inside it, nothing else turns the app; and a month of twenty-nine ends at the next Fajr, nobody having said on that night that it is over', () => {
    const changes: string[] = []
    let before = at(FROM)
    for (const t of instants.slice(1)) {
      const { fajr, maghrib } = times(ymd(t))
      const midnight = Date.UTC(ymd(t).y, ymd(t).m - 1, ymd(t).d) - 3 * 3600_000
      // around every instant that could turn it, a millisecond before and at it
      for (const [what, now] of [['midnight', midnight], ['before fajr', fajr - 1], ['fajr', fajr], ['noon', t], ['before maghrib', maghrib - 1], ['maghrib', maghrib], ['night', maghrib + 3 * 3600_000]] as const) {
        const keys = at(now)
        if (keys !== before) {
          const h = hijriOf(ymd(t))!
          changes.push(`${h.day}/${h.month}/${h.year} ${what}: ${before || '-'} > ${keys || '-'}`)
        }
        before = keys
      }
    }
    // the eve is Sha'ban's last day, and the leaving is on Ramadan's last (29 or 30, by the calendar of that year)
    const last = (month: number, year: number) => Math.max(...instants.map((t) => hijriOf(ymd(t))!).filter((h) => h.month === month && h.year === year).map((h) => h.day))
    // (with no announcement at all, as here: engine.ts `doubtfulEve`, occasions-doubt-1225.test.ts)
    const turn = (month: number, y: number) => (last(month, y) === 30 ? `30/${month}/${y} maghrib` : `1/${month + 1}/${y} fajr`)
    expect(changes).toEqual(
      [1448, 1449].flatMap((y) => [
        `${turn(8, y)}: - > ramadan`,
        `20/9/${y} maghrib: ramadan > ramadan+lastTen`,
        `${turn(9, y)}: ramadan+lastTen > -`,
      ]),
    )
  })

  /** The home's line on every noon of 1449, by what is known of the two Eids: the Hijri days each occasion was «today» on,
   *  and the Eids it called «tomorrow». */
  const lineOf = (eids?: Eids) => {
    const today: Record<string, string[]> = {}
    const tomorrow: string[] = []
    const marked = new Set(calendar.not_marked.days.map((d) => `${d.month}-${d.day}`))
    expect(FORBIDDEN.every((f) => marked.has(`${f.month}-${f.day}`))).toBe(true)
    for (const t of year1449) {
      const d = ymd(t)
      const o = nextOccasion(new Date(d.y, d.m - 1, d.d, 12), (x) => hijriParts(new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate(), 12)), 0, 'UTC'), undefined, eids)
      expect(o, iso(t)).not.toBeNull() // the line always has a next one
      const h = hijriOf(d)!
      if (o!.days === 0) {
        expect(marked.has(`${h.month}-${h.day}`), iso(t)).toBe(false)
        ;(today[o!.occasion.key] ??= []).push(`${h.month}-${h.day}`)
      }
      if (o!.days === 1 && o!.occasion.key.startsWith('eid')) tomorrow.push(`${o!.occasion.key} ${h.month}-${h.day}`)
    }
    return { today, tomorrow }
  }

  it('a phone nobody told of an Eid says «today» or «tomorrow» of none, the whole year (occasions/eid-rule.ts); the unmarked days never', () => {
    const { today, tomorrow } = lineOf()
    expect([today.eid_fitr, today.eid_adha, tomorrow]).toEqual([undefined, undefined, []])
    expect(today.arafah).toEqual(['12-9'])
    expect(today.ramadan).toEqual(['9-1'])
  })

  it('told by the server, each Eid is «today» on its own day and no other, and «tomorrow» on its eve', () => {
    const on = (month: number, day: number) => ymd(year1449.find((t) => ((h) => h.month === month && h.day === day)(hijriOf(ymd(t))!))!)
    const last = Math.max(...year1449.map((t) => hijriOf(ymd(t))!).filter((h) => h.month === 9).map((h) => h.day))
    const { today, tomorrow } = lineOf({ fitr: on(10, 1), adha: on(12, 10) })
    expect([today.eid_fitr, today.eid_adha]).toEqual([['10-1'], ['12-10']])
    // the Adha's eve is Arafah, which is «today» itself
    expect(tomorrow).toEqual([`eid_fitr 9-${last}`])
    expect(today.arafah).toEqual(['12-9'])
    expect(today.ramadan).toEqual(['9-1'])
  })
})

it('the prayer times are there and in order every day, also where the clock changes and far north', () => {
  const places: Record<string, LatLng> = { Riyadh: RIYADH, London: { lat: 51.5, lng: -0.12 }, 'New York': { lat: 40.7, lng: -74 }, Jakarta: { lat: -6.2, lng: 106.8 }, Sydney: { lat: -33.9, lng: 151.2 }, Oslo: { lat: 59.9, lng: 10.75 } }
  for (const [name, p] of Object.entries(places))
    for (const t of instants) {
      const x = dayTimes(p, ymd(t))
      const all = [x.fajr, x.sunrise, x.dhuhr, x.asr, x.maghrib, x.isha].map((d) => d.getTime())
      expect(all.every(Number.isFinite) && all.every((v, i) => i === 0 || v > all[i - 1]), `${name} ${iso(t)}`).toBe(true)
    }
})

/** Every day has an item; none on two days running; and the whole list is met in turn before one comes back. */
function rotates(label: string, size: number, of: (t: number) => string | number | null | undefined) {
  const got = instants.map((t) => of(t))
  got.forEach((x, i) => {
    expect(x ?? null, `${label}: nothing on ${iso(instants[i])}`).not.toBeNull()
    if (size > 1) expect(x, `${label}: the same on two days running, ${iso(instants[i])}`).not.toBe(got[i - 1])
  })
  expect(new Set(got.slice(0, size)).size, `${label}: repeats before its list is done`).toBe(Math.min(size, DAYS))
}

describe('what changes every day never runs out', () => {
  it('the ayah, the saying, the name, the ayah’s occasion', () => {
    rotates('ayah', DAILY_AYAT.length, (t) => dailyAyah(t)?.id)
    rotates('saying', SALAF_CARDS.length, (t) => salafOfDay(t)?.n)
    rotates('name', NAMES_COUNT, (t) => nameCardOfDay(iso(t)).n)
    expect(names.count).toBe(NAMES_COUNT)
    // the reminder names the same name as the card
    for (const t of instants) expect(nameOfRiyadhDay(iso(t))).toBe(nameCardOfDay(iso(t)).name)
    expect(ASBAB_AYAT.length).toBeGreaterThan(0)
  })

  it('the hadith of the day, by the Worker’s own lists: Arabic, and every language with a list', () => {
    for (const t of instants) expect(daySeq(t)).toBeGreaterThanOrEqual(0)
    instants.forEach((t, i) => i && expect(daySeq(t), iso(t)).not.toBe(daySeq(instants[i - 1])))
    for (const lang of Object.keys(dayLangs.langs)) rotates(`hadith ${lang}`, daySeqsIn(lang).length, (t) => daySeqIn(lang, t))
  })
})

// The files the app carries (web/public/qudsi and hadith-day, written from data/processed by the build, never in git).
const FILES = path.join(ROOT, 'web/public')
const HAVE = fs.existsSync(path.join(FILES, 'qudsi/ar.json')) && fs.existsSync(path.join(FILES, 'hadith-day/ar.json'))
describe.skipIf(!HAVE)('with the files the app carries, and no server at all', () => {
  const real = globalThis.fetch
  const asked: string[] = []
  beforeAll(() => {
    globalThis.fetch = (async (url: string) => {
      asked.push(url)
      const f = path.join(FILES, url)
      if (!/^\/(qudsi|hadith-day)\/[a-z]+\.json$/.test(url) || !fs.existsSync(f)) return new Response('', { status: 404 })
      return new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } })
    }) as typeof fetch
  })
  afterAll(() => void (globalThis.fetch = real))

  it('the qudsi hadith: every day in Arabic, and in every language that has a file', async () => {
    const langs = fs.readdirSync(path.join(FILES, 'qudsi')).map((f) => f.replace('.json', ''))
    expect(langs.length).toBeGreaterThan(20)
    for (const lang of langs) {
      const got = new Map<number, number | null>()
      for (const t of instants) {
        const q = await bundledQudsi(lang, t)
        got.set(t, q?.item ? q.n : null)
      }
      rotates(`qudsi ${lang}`, lang === 'ar' ? 164 : (JSON.parse(fs.readFileSync(path.join(FILES, `qudsi/${lang}.json`), 'utf8')) as { numbers: number[] }).numbers.length, (t) => got.get(t))
    }
  })

  it('the hadith of the day: a text every day, in Arabic and in every language with a list', async () => {
    const langs = ['ar', ...Object.keys(dayLangs.langs)]
    for (const lang of langs)
      for (const t of instants) {
        const h = (await bundledToday(lang, t))?.hadith
        expect(h?.ar.text?.trim(), `${lang} ${iso(t)}`).toBeTruthy()
      }
  })

  it('nothing else was asked for', () => {
    expect(asked.filter((u) => !/^\/(qudsi|hadith-day)\//.test(u))).toEqual([])
  })
})
