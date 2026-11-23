// Add-on 0072-add246 §2–§3 (release 1.3.1): a widget for every card of «يومك», «اليوم» with the weather, and the lock
// screen. The app writes the new widgets' block (web/src/native/widget-more.ts) from its own engines; these check that
// block's pure parts, the card a widget's tap opens, and that the Swift side reads the same names.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'

class MemStorage {
  m = new Map<string, string>()
  getItem = (k: string) => this.m.get(k) ?? null
  setItem = (k: string, v: string) => void this.m.set(k, v)
  removeItem = (k: string) => void this.m.delete(k)
  clear = () => this.m.clear()
}
vi.stubGlobal('localStorage', new MemStorage())

const ROOT = path.resolve(__dirname, '../..')
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8')

const more = await import('../../web/src/native/widget-more')
const { moreStrings, MORE_STRINGS } = await import('../../web/src/native/widget-strings-131')
const { hoursOf, weatherOf } = await import('../../web/src/v2/home/sky/weather')
const { cardOfPath } = await import('../../web/src/v2/home/yourday/open-card')
const { widgetPath } = await import('../../web/src/native/NativeDevice')
const { CARD_IDS } = await import('../../web/src/v2/home/yourday/model')
const { occasionOf } = await import('../../web/src/native/widget-data')

const item = { n: 12, text: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه قال: قال الله تعالى: …', grade: 'صحيح', takhrij: 'متفق عليه', narrator: 'عَنْ أَبِي هُرَيْرَةَ رضي الله عنه' }

describe('the qudsi of the day from the bundle (add246 §2.2)', () => {
  it('Arabic: the text, «حديث ١٢ من ١٦٤», the narrator, and a tap that opens its card', () => {
    const r = more.qudsiRow({ day: '2026-11-23', m: 164, n: 12, item, he: null }, 'ar', 'حديث {n} من {m}', 'ar')!
    expect(r.count).toBe('حديث ١٢ من ١٦٤')
    expect(r.narrator).toBe(item.narrator)
    expect(r.text).toBe(item.text)
    expect(r.url).toBe('imuslim://card/qudsi')
    // the Riyadh day (the Worker's): midnight at +03:00
    expect(r.start).toBe(Date.parse('2026-11-22T21:00:00Z'))
    expect(r.end - r.start).toBe(86_400_000)
  })

  it('another language: HadeethEnc’s own translation with its grade, never the Arabic alone', () => {
    const tr = { text: 'Allah said: …', lang: 'en', grade: 'Authentic', attribution: 'Agreed upon' }
    const r = more.qudsiRow({ day: '2026-11-23', m: 164, n: 12, item, he: { tr } }, 'en', 'Hadith {n} of {m}', 'en')!
    expect(r.text).toBe('Allah said: …')
    expect(r.textLang).toBe('en')
    expect([r.grade, r.takhrij, r.count]).toEqual(['Authentic', 'Agreed upon', 'Hadith 12 of 164'])
    expect(more.qudsiRow({ day: '2026-11-23', m: 164, n: 12, item, he: null }, 'en', 'Hadith {n} of {m}', 'en')).toBeNull()
    expect(more.qudsiRow({ day: '2026-11-23', m: 164, n: null, item: null, he: null }, 'ar', 'حديث {n} من {m}', 'ar')).toBeNull()
  })
})

describe('the wird, the khatma and the fasting days (add246 §2.3)', () => {
  const sura = (n: number) => `S${n}`
  const plan = { v: 1, what: { kind: 'juz', n: 30 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 10], [78, 20], [78, 30], [78, 40]], done: 1, doneOn: '2026-11-22', start: '2026-11-21' } as never

  it('«وِردي اليوم»: today’s new portion first, the review, the khatma; the ring is the plan’s memorised days', () => {
    const w = more.wirdOf(plan, '2026-11-23', [582], { days: 30, done: 2 }, 'en', sura)!
    expect(w.rows.map((r) => r.part)).toEqual(['new', 'review', 'khatma'])
    expect(w.rows[0].line).toBe('S78 11–20')
    expect([w.done, w.total, w.fraction]).toEqual([1, 4, 0.25])
    expect(w.url).toBe('imuslim://today/wird')
    expect(more.wirdOf(null, '2026-11-23', [], { days: 30, done: 0 }, 'en', sura)).toBeNull()
  })

  it('«ختمتي»: the next portion of thirty and the share done', () => {
    const k = more.khatmaOf({ days: 30, done: 3 }, 'ar', sura)
    expect([k.done, k.total, k.started]).toEqual([3, 30, true])
    expect(k.progress).toBe('٣ / ٣٠')
    expect(more.khatmaOf({ days: 30, done: 0 }, 'ar', sura).started).toBe(false)
  })

  it('«أيام الصيام»: the calendar’s marks with its words (Mondays and Thursdays, the white days)', () => {
    const days = Array.from({ length: 14 }, (_, k) => {
      const d = new Date(Date.UTC(2026, 10, 23 + k))
      return { date: d.toISOString().slice(0, 10), start: d.getTime() }
    })
    const f = more.fastingDays(days, 0, 'en')
    // 23 November 2026 is a Monday
    expect(f[0].date).toBe('2026-11-23')
    expect(f.every((x) => x.name && x.status)).toBe(true)
    expect(f.some((x) => x.date === '2026-11-26')).toBe(true) // Thursday
  })

  it('the shortcuts: each opens a page the app routes', () => {
    for (const l of more.widgetLinks('ar')) {
      const p = widgetPath(l.url)
      expect(p, l.id).toMatch(/^\/(today\/(qibla|times|lesson\/(prayer|wudu))|ask|quran|books|start\/islam)$/)
      expect(l.name).not.toMatch(/\n/)
    }
  })
})

describe('the weather the widget starts from, and its look', () => {
  it('the hours kept for the place, an hour back to 36 ahead, in the sky’s four states', () => {
    const t0 = Date.parse('2026-11-23T12:00:00Z')
    const time = Array.from({ length: 72 }, (_, i) => new Date(t0 - 24 * 3600_000 + i * 3600_000).toISOString().slice(0, 16))
    const s = { lat: 24.7, lng: 46.7, fetched: t0 - 600_000, time, cloud: time.map((_, i) => (i % 4) * 30), precip: time.map(() => 0), code: time.map(() => 0), temp: time.map(() => 21.4) }
    const h = hoursOf(s, 24.6877, 46.7219, t0)!
    expect(h.fetched).toBe(t0 - 600_000)
    expect(h.hours[0].at).toBe(t0 - 3600_000)
    expect(h.hours.at(-1)!.at).toBeLessThanOrEqual(t0 + 36 * 3600_000)
    expect(h.hours.every((x) => x.state === weatherOf(s.cloud[time.indexOf(new Date(x.at).toISOString().slice(0, 16))], 0, 0))).toBe(true)
    expect(hoursOf(s, 21.49, 39.19, t0)).toBeNull() // another city: nothing
  })

  it('«السماء» under every look of «مظهر يومك» but «الأصلي», which keeps the widgets’ first look', () => {
    expect(more.widgetLookOf(undefined)).toBe('sky')
    expect(more.widgetLookOf('drawn')).toBe('sky')
    expect(more.widgetLookOf('original')).toBe('classic')
  })

  it('the occasion line of a day, as the date card writes it', () => {
    const o = occasionOf('en', new Date('2026-11-23T09:00:00Z'), 0)
    if (o.occasion) expect(o.occasion).toMatch(/ · /)
  })
})

describe('the card a widget opens, and the strings', () => {
  it('imuslim://card/<id> names a card of «يومك»; anything else is not a card', () => {
    expect(cardOfPath(widgetPath('imuslim://card/qudsi')!)).toBe('qudsi')
    expect(cardOfPath(widgetPath('imuslim://card/shareAjr')!)).toBe('shareAjr')
    expect(cardOfPath('/card/nothing')).toBeNull()
    expect(cardOfPath('/today/times')).toBeNull()
    expect(CARD_IDS).toContain('qudsi')
  })

  it('Arabic and English only, the others English, never Arabic; the review file holds every key', () => {
    expect(Object.keys(MORE_STRINGS).sort()).toEqual(['ar', 'en'])
    expect(moreStrings('fr')).toBe(MORE_STRINGS.en)
    expect(moreStrings('ur')).toBe(MORE_STRINGS.en)
    expect(Object.keys(moreStrings('ar').names).sort()).toEqual(Object.keys(moreStrings('en').names).sort())
  })

  it('the Swift side reads the same block: WidgetData.More and its kinds', () => {
    const data = read('web/ios/App/MuslimWidgets/WidgetData.swift')
    for (const k of ['look', 'names', 'labels', 'geo', 'weather', 'qudsiDays', 'wird', 'khatma', 'fasting', 'links', 'share']) expect(data, k).toMatch(new RegExp(`var ${k}: `))
    expect(data).toContain('var more: More?')
    expect(data).toContain('var occasion: String?')
    const kinds = read('web/ios/App/MuslimWidgets/MoreWidgets.swift')
    for (const k of ['MuslimDay', 'MuslimQudsi', 'MuslimWird', 'MuslimKhatma', 'MuslimFasting', 'MuslimShareAjr', 'MuslimLinks']) expect(kinds).toContain(`"${k}"`)
  })
})
