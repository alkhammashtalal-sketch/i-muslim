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
  it('Arabic: the text, «حديث ١٢ من ١٦٤», the narrator, and a tap that opens the hadith itself', () => {
    const r = more.qudsiRow({ day: '2026-11-23', m: 164, n: 12, item, he: null }, 'ar', 'حديث {n} من {m}', 'ar')!
    expect(r.count).toBe('حديث ١٢ من ١٦٤')
    expect(r.narrator).toBe(item.narrator)
    expect(r.text).toBe(item.text)
    // the hadith itself on its own page (add-on 0072-add247 §1.1), no longer the home card
    expect(r.url).toBe('imuslim://today/qudsi/12')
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

  it('its line stands alone and begins with the sura’s name as the file writes it (an isolate, whose letters say nothing of the line’s own direction): in a right-to-left language it says it first', () => {
    // «٦ – يوسف ٥٢ هود» on the real board of 27 December 2026
    const iso = (n: number) => `\u2068${n === 11 ? 'هود' : 'يوسف'}\u2069`
    for (const lang of ['ar', 'ur', 'fa'] as const) expect(more.rangeText([11, 6], [12, 52], iso, lang)[0], lang).toBe('\u200f')
    expect(more.rangeText([11, 6], [12, 52], iso, 'ar').slice(1)).toBe('\u2068هود\u2069 ٦ – \u2068يوسف\u2069 ٥٢')
    expect(more.rangeText([11, 6], [12, 52], iso, 'en')).toBe('\u2068هود\u2069 6 – \u2068يوسف\u2069 52')
    expect(more.khatmaOf({ days: 30, done: 3 }, 'ar', iso).line[0]).toBe('\u200f')
  })

  it('«أيام الصيام»: the calendar’s marks with its words (Mondays and Thursdays, the white days)', () => {
    const days = Array.from({ length: 14 }, (_, k) => {
      const d = new Date(Date.UTC(2026, 10, 23 + k))
      return { date: d.toISOString().slice(0, 10), start: d.getTime() }
    })
    const f = more.fastingDays(days, 0, 'en', null)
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

  it('the library shortcut reads «المكتبة» as the home tile does, not «مكتبة العقيدة» (decision 432 (1))', () => {
    const name = (lang: 'ar' | 'en') => more.widgetLinks(lang).find((l) => l.id === 'books')!.name
    expect(name('ar')).toBe('المكتبة')
    expect(name('en')).toBe('Library')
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

  it('«السماء» under every look of «مظهر يومك» (the widgets’ first look went with «الأصلي», 16 December)', () => {
    expect(more.widgetLookOf(undefined)).toBe('sky')
    // «الأصلي» (the classic widget) and «السماء المرسومة» removed on 16 December: a stored one is the default's sky
    expect(more.widgetLookOf('drawn')).toBe('sky')
    expect(more.widgetLookOf('original')).toBe('sky')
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

  it('the eight have their own words, the packs hold the rest, a language with none reads English, never Arabic; every key everywhere', async () => {
    const { MORE_STRINGS_TABLE_ID } = await import('../../web/src/native/widget-strings-131')
    expect(Object.keys(MORE_STRINGS).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
    expect(moreStrings('fr')).toBe(MORE_STRINGS.fr)
    expect(moreStrings('fr').names.wird.name).toBe('Mon wird du jour')
    expect(moreStrings('fr')).not.toBe(MORE_STRINGS.en)
    expect(moreStrings('zz' as never)).toBe(MORE_STRINGS.en)
    expect(Object.keys(moreStrings('ar').names).sort()).toEqual(Object.keys(moreStrings('en').names).sort())
    const slots = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join(',')
    const flat = (m: typeof MORE_STRINGS.en) => ({
      ...Object.fromEntries(Object.entries(m.names).flatMap(([k, v]) => [[`names.${k}.name`, v.name], [`names.${k}.desc`, v.desc]])),
      lastReading: m.lastReading, fastingNext: m.fastingNext, fastingNone: m.fastingNone, hifz: m.hifz, noPlan: m.noPlan, noKhatma: m.noKhatma,
    }) as Record<string, string>
    const en = flat(MORE_STRINGS.en)
    expect(Object.keys(en)).toHaveLength(20)
    const files = [...fs.readdirSync(path.join(ROOT, 'web/src/i18n/packs')).filter((f) => f.endsWith('.json')).map((f) => `web/src/i18n/packs/${f}`), 'web/src/anylang/ready-ui/ko.json', ...['ak', 'ff', 'lg', 'ln', 'om', 'rn'].map((c) => `scripts/anylang/ui-human-1.3.1/${c}.json`)]
    expect(files.length).toBe(29)
    const tables: [string, Record<string, string>][] = files.map((f) => [f, (JSON.parse(read(f)) as Record<string, Record<string, string>>)[MORE_STRINGS_TABLE_ID]])
    for (const l of ['ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) tables.push([l, flat(MORE_STRINGS[l])])
    for (const [f, t] of tables) {
      expect(t, f).toBeDefined()
      expect(Object.keys(t).sort(), f).toEqual(Object.keys(en).sort())
      for (const k of Object.keys(en)) {
        expect(slots(t[k]), `${f} ${k}`).toBe(slots(en[k]))
        expect(t[k], `${f} ${k}`).not.toMatch(/[!！]/)
        if (!/(ur|fa|ku|ps)(\.json)?$/.test(f)) expect(t[k], `${f} ${k}`).not.toMatch(/[\u0600-\u06ff]/)
        expect(t[k], `${f} ${k}`).not.toBe(en[k])
      }
    }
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

// WIDGET_SAMPLES_131=<dir>: the boards' and snapshots' files (relay/w1/home-design/widgets-1.3.1/, web/scripts/
// widget-render-131.sh): the 0046/0053 samples (Taif, 14 October 2026, 14:03), with the 1.3.1 block the app writes
// (the qudsi from the app's own bundle, web/public/qudsi, generated from data/processed), a memorisation plan, a khatma,
// and the occasions; the weather's states are set by the renderer.
describe.runIf(!!process.env.WIDGET_SAMPLES_131)('widget 1.3.1 samples for the boards', () => {
  it('writes sample-ar.json and sample-en.json', async () => {
    const out = process.env.WIDGET_SAMPLES_131!
    fs.mkdirSync(out, { recursive: true })
    vi.stubGlobal('fetch', async (url: string) => {
      const m = /^\/qudsi\/([a-z]+)\.json$/.exec(String(url))
      if (!m) throw new Error('offline')
      const f = path.join(ROOT, 'web/public/qudsi', `${m[1]}.json`)
      if (!fs.existsSync(f)) return new Response('', { status: 404 })
      return new Response(fs.readFileSync(f), { headers: { 'content-type': 'application/json' } })
    })
    vi.useFakeTimers({ toFake: ['Date'] })
    const now = new Date('2026-10-14T11:03:00Z')
    vi.setSystemTime(now)
    const st = localStorage as unknown as MemStorage
    for (const lang of ['ar', 'en'] as const) {
      st.clear()
      st.setItem('imuslim.settings.v1', JSON.stringify({ lang, content: lang }))
      st.setItem('muslim.wird.v1', JSON.stringify({ v: 1, what: { kind: 'juz', n: 30 }, lines: 5, after: { new: 'fajr', review: 'asr', khatma: 'isha' }, withKhatma: true, from: [78, 1], ends: [[78, 16], [78, 30], [78, 40], [79, 14], [79, 26], [79, 46]], done: 2, doneOn: '2026-10-13', start: '2026-10-12' }))
      st.setItem('muslim.reading.v1', JSON.stringify({ ward: { days: 30, done: 11, reminder: false, since: '2026-10-01' } }))
      const base = JSON.parse(fs.readFileSync(path.join(process.env.WIDGET_BASE ?? path.join(ROOT, 'out/v2-shots/0053'), `sample-${lang}.json`), 'utf8'))
      for (const d of base.days) {
        Object.assign(d, occasionOf(lang, new Date(d.start + 12 * 3600_000), 0))
        // the day's six skies (widget-data.ts skyOfDay), from the sample's own times
        const at = (k: string) => d.times.find((x: { key: string }) => x.key === k)?.at
        if (!d.sky && at('fajr')) d.sky = [['night', d.start], ['fajr', at('fajr')], ['morning', at('sunrise')], ['dhuhr', at('dhuhr')], ['asr', at('asr')], ['maghrib', at('maghrib')], ['night', at('isha')]].map(([state, t]) => ({ state, at: t }))
      }
      base.more = await more.buildMore(now, lang, lang, { lat: 21.2703, lng: 40.4158 }, base.days, 0)
      fs.writeFileSync(path.join(out, `sample-${lang}.json`), JSON.stringify(base))
      expect(base.more.qudsiDays.length).toBeGreaterThan(0)
      expect(base.more.wird).not.toBeNull()
    }
    vi.useRealTimers()
  }, 60_000)
})
