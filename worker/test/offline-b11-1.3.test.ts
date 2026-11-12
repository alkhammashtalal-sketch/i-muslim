// «بلا إنترنت» (B11 of release 1.3, add-on 0072-add160 §ب11): the reads the app now keeps once read and answers with no
// connection — any hadith page, the names, the starting path's stories, the prayer lesson, the translator's notes and
// al-Saʿdi's translations, the widgets' days — and the two it rebuilds: the day's hadith (never an older day's) and the
// name of a day (the rotation's card, kept once read). Quran Foundation's reads are never kept (their six days).
// The audit and the screens: relay/w1/0072-review-queue/offline-1.3/audit.md and web/e2e/offline-1.3.spec.ts.
import { describe, expect, it } from 'vitest'
import namesDaily from '../../data/names-daily.json'
import { createOffline, type Kv } from '../../web/src/native/offline'
import { nameCardOfDay, nameDayFromEntry, offlineRoute, riyadhDayOf, todayFromDays, type DayBrief } from '../../web/src/native/offline-data'
import { ML } from '../../web/src/quran/api'
import { nameDayIndex, nameEntry, nameOfDay } from '../src/names-day'
import { toolHadithIds, warmPaths } from '../../web/scripts/native-offline-gen'
import { ASBAB_ALL_IDS } from '../../shared/asbab'
import calendar from '../../data/calendar-events.json'
import wudu from '../../web/src/lessons/wudu-data.json'
import { riyadhDay } from '../src/lib/keys'

const r = (p: string) => offlineRoute(new URL(`https://x.test${p}`), ML)

describe('B11: which reads are kept', () => {
  it('the static reads of the Worker are kept once read; QF and the live ones never', () => {
    for (const p of [
      '/api/hadith/5503?lang=fr',
      '/api/hadith/5503/same-topic',
      '/api/hadith/5503/quiz?lang=en',
      '/api/starter/salah/stories?lang=fr',
      '/api/lessons/prayers',
      '/api/translator-notes/2/255',
      '/api/saadi-tr/2/255',
      '/api/today/days?n=60&lang=fr',
    ])
      expect(r(p), p).toEqual({ kind: 'kept' })
    expect(r('/api/today?lang=fr')).toEqual({ kind: 'today', lang: 'fr' })
    expect(r('/api/names/list')).toEqual({ kind: 'bundled', rel: 'names/list.json' })
    expect(r('/api/names/entry/12')).toEqual({ kind: 'bundled', rel: 'names/entry/12.json' })
    expect(r('/api/books')).toEqual({ kind: 'bundled', rel: 'books.json' })
    expect(r('/api/names/day?day=2026-11-12&lang=fr')).toEqual({ kind: 'nameDay', day: '2026-11-12' })
    for (const p of ['/api/qf/translit/1', '/api/qf/wbw/2:255', '/api/qf/katheer-en/2/255', '/api/qf/page/3', '/api/ask', '/api/sources/status', '/api/mosques', '/api/explain', '/api/hadith/day'])
      expect(r(p), p).toBeNull()
  })
})

describe('B11: the reads kept once online (the manifest’s `warm`)', () => {
  const warm = warmPaths()
  it('the hadiths of the screens by their ids, the names’ hadiths not in the app, the stories; never «سبب النزول» or QF', () => {
    const pages = warm.filter((p) => p.startsWith('/api/hadith/')).map((p) => p.match(/^\/api\/hadith\/(\d+)\?lang=\{lang\}$/)![1])
    expect(pages).toContain('6183') // the calendar's occasion
    expect(pages).toContain('3534') // the wudu lesson
    for (const e of (calendar as unknown as { events?: { hadith_id?: string }[] }).events ?? []) if (e.hadith_id) expect(pages).toContain(e.hadith_id)
    for (const id of Object.keys((wudu as { hadith: Record<string, unknown> }).hadith)) expect(pages).toContain(id)
    for (const id of ASBAB_ALL_IDS) expect(pages).not.toContain(id)
    const tools = warm.filter((p) => p.startsWith('/api/adhkar/hadith/'))
    expect(tools).toContain('/api/adhkar/hadith/65925?lang={lang}')
    for (const id of toolHadithIds()) expect(tools).not.toContain(`/api/adhkar/hadith/${id}?lang={lang}`)
    expect(warm.filter((p) => p.startsWith('/api/starter/'))).toHaveLength(10)
    expect(warm.every((p) => p.endsWith('lang={lang}') && !p.includes('/api/qf/'))).toBe(true)
    expect(toolHadithIds()).toContain('6259')
    // Each is a route the app keeps.
    for (const p of warm) expect(r(p.replace('{lang}', 'fr')), p).not.toBeNull()
  })
})

describe('B11: the rebuilt answers equal the Worker’s', () => {
  it('the name of a day: the rotation’s card, and the entry’s answer without its neighbours', () => {
    const env = { NAMES_READINGS: 'on' } as never
    for (const day of ['2026-10-22', '2026-11-12', '2027-03-01', '2026-01-01']) {
      const n = nameCardOfDay(day, namesDaily.epoch, namesDaily.cards)
      expect(n).toBe(nameDayIndex(day) + 1)
      expect(nameDayFromEntry(day, JSON.parse(JSON.stringify(nameEntry(env, n))))).toEqual(JSON.parse(JSON.stringify(nameOfDay(env, day))))
    }
  })
  it('the day’s hadith from the widgets’ days: that day only, Arabic as served and HadeethEnc’s row in the language', () => {
    expect(riyadhDayOf(Date.parse('2026-11-12T21:30:00Z'))).toBe(riyadhDay(Date.parse('2026-11-12T21:30:00Z')))
    const days: DayBrief[] = [
      { day: '2026-11-12', hadith: { id: '5503', text: 'نص', grade: 'صحيح', attribution: 'متفق عليه', tr: { lang: 'fr', text: 'texte' } } },
      { day: '2026-11-13', hadith: null },
    ]
    expect(todayFromDays(days, '2026-11-12', 'fr')).toEqual({
      day: '2026-11-12',
      hadith: { ar: { id: '5503', lang: 'ar', text: 'نص', grade: 'صحيح', attribution: 'متفق عليه' }, tr: { id: '5503', lang: 'fr', text: 'texte' } },
    })
    expect(todayFromDays(days, '2026-11-12', 'ar')?.hadith).toEqual({ ar: { id: '5503', lang: 'ar', text: 'نص', grade: 'صحيح', attribution: 'متفق عليه' } })
    expect(todayFromDays(days, '2026-11-12', 'en')?.hadith?.tr).toBeUndefined()
    expect(todayFromDays(days, '2026-11-13', 'fr')).toEqual({ day: '2026-11-13', hadith: null })
    expect(todayFromDays(days, '2026-11-14', 'fr')).toBeNull()
  })
})

const OFF = { NAMES_READINGS: 'off', NAMES_ENRICHED: 'off' } as never
function device(now: { t: number }, opts: { namesInApp?: boolean } = {}) {
  const files = new Map<string, string>()
  const kv: Kv = {
    get: async (p) => files.get(p) ?? null,
    put: async (p, d) => void files.set(p, d),
    remove: async (p) => void files.delete(p),
    list: async (dir) => [...files.keys()].filter((k) => k.startsWith(`${dir}/`)).map((k) => k.slice(dir.length + 1)),
  }
  const net = { online: true, answers: new Map<string, unknown>(), calls: [] as string[] }
  const offline = createOffline({
    kv,
    apiBase: 'https://api.test',
    meaningLangs: ['fr'],
    timeoutMs: 50,
    now: () => now.t,
    bundle: async (rel) => {
      if (rel === 'manifest.json') return JSON.stringify({ built: '', suras: 114, adhkar: { categories: [], langs: ['ar'] }, hadiths: [], langs: ['ar'], names: { epoch: namesDaily.epoch, cards: namesDaily.cards }, warm: ['/api/hadith/5503?lang={lang}', '/api/hadith/404?lang={lang}', '/api/starter/salah/stories?lang={lang}'] })
      // The app's copy of the name cards: the readings switched off (web/scripts/native-offline-gen.ts).
      const n = rel.match(/^names\/entry\/(\d+)\.json$/)
      return n && opts.namesInApp ? JSON.stringify(nameEntry(OFF, Number(n[1]))) : null
    },
    net: async (href) => {
      net.calls.push(href)
      if (!net.online) throw new TypeError('Failed to fetch')
      const u = new URL(href)
      const a = net.answers.get(u.pathname + u.search)
      return a === undefined ? new Response('', { status: 404 }) : new Response(JSON.stringify(a), { status: 200 })
    },
  })
  const get = async (p: string) => {
    const res = await offline.answer(`https://api.test${p}`)
    return res && res.ok ? await res.json() : res ? res.status : null
  }
  // the kept index is written a second after a read
  const settle = () => new Promise((res) => setTimeout(res, 20))
  return { offline, net, get, settle, files }
}

describe('B11: on the device', () => {
  it('a hadith page read once opens again with no connection', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now)
    d.net.answers.set('/api/hadith/5503?lang=fr', { ar: { id: '5503', lang: 'ar', text: 'نص' } })
    expect(await d.get('/api/hadith/5503?lang=fr')).toEqual({ ar: { id: '5503', lang: 'ar', text: 'نص' } })
    await d.settle()
    d.net.online = false
    expect(await d.get('/api/hadith/5503?lang=fr')).toEqual({ ar: { id: '5503', lang: 'ar', text: 'نص' } })
    await expect(d.get('/api/hadith/1751?lang=fr')).rejects.toThrow()
  })

  it('the day’s hadith: the kept answer that same day, the widgets’ day after it, never an older day’s', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now)
    const today = { day: '2026-11-12', hadith: { ar: { id: '1', lang: 'ar', text: 'اليوم', title: 'عنوان' } } }
    d.net.answers.set('/api/today?lang=ar', today)
    d.net.answers.set('/api/today/days?n=60', { from: '2026-11-12', days: [{ day: '2026-11-13', hadith: { id: '2', text: 'غدًا', grade: 'صحيح', attribution: 'رواه مسلم' } }] })
    expect(await d.get('/api/today?lang=ar')).toEqual(today)
    expect((await d.get('/api/today/days?n=60')).days).toHaveLength(1)
    await d.settle()
    d.net.online = false
    // The same day: the whole answer that was kept.
    expect(await d.get('/api/today?lang=ar')).toEqual(today)
    // The next day: that day's hadith from the widgets' days.
    now.t = Date.parse('2026-11-13T09:00:00Z')
    expect(await d.get('/api/today?lang=ar')).toEqual({ day: '2026-11-13', hadith: { ar: { id: '2', lang: 'ar', text: 'غدًا', grade: 'صحيح', attribution: 'رواه مسلم' } } })
    // A day neither has: nothing (the card stays hidden), never yesterday's hadith.
    now.t = Date.parse('2026-11-20T09:00:00Z')
    await expect(d.get('/api/today?lang=ar')).rejects.toThrow()
  })

  it('the name of a day: kept for that day, else that day’s card kept from its page or another day', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now)
    const env = { NAMES_READINGS: 'on' } as never
    const n = nameDayIndex('2026-11-13') + 1
    d.net.answers.set(`/api/names/entry/${n}`, JSON.parse(JSON.stringify(nameEntry(env, n))))
    await d.get(`/api/names/entry/${n}`)
    await d.settle()
    d.net.online = false
    expect(await d.get('/api/names/day?day=2026-11-13&lang=ar')).toEqual(JSON.parse(JSON.stringify(nameOfDay(env, '2026-11-13'))))
    await expect(d.get('/api/names/day?day=2026-11-14&lang=ar')).rejects.toThrow()
  })

  it('the name of a day never read: the app’s own card, without the readings', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now, { namesInApp: true })
    d.net.online = false
    const day = await d.get('/api/names/day?day=2026-11-14&lang=fr')
    expect(day).toEqual(JSON.parse(JSON.stringify(nameOfDay(OFF, '2026-11-14'))))
    expect(day.readings).toBeUndefined()
    expect(await d.get('/api/names/entry/7')).toEqual(JSON.parse(JSON.stringify(nameEntry(OFF, 7))))
  })

  it('the kept reads of the screens: read once in a language with a connection, then answered with none', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now)
    d.net.answers.set('/api/hadith/5503?lang=fr', { ar: { id: '5503' } })
    d.net.answers.set('/api/starter/salah/stories?lang=fr', { step: 'salah', stories: [] })
    expect(await d.offline.ensureKept('fr')).toBe('done')
    const asked = d.net.calls.length
    // A second call within 30 days asks nothing.
    expect(await d.offline.ensureKept('fr')).toBe('done')
    expect(d.net.calls.length).toBe(asked)
    d.net.online = false
    expect(await d.get('/api/hadith/5503?lang=fr')).toEqual({ ar: { id: '5503' } })
    expect(await d.get('/api/starter/salah/stories?lang=fr')).toEqual({ step: 'salah', stories: [] })
    // With no connection it stops at the first read and says so.
    expect(await d.offline.ensureKept('en')).toBe('partial')
    expect(await d.offline.ensureKept('x1')).toBe('none')
  })

  it('Quran Foundation’s reads are not kept: nothing is written for them', async () => {
    const now = { t: Date.parse('2026-11-12T09:00:00Z') }
    const d = device(now)
    expect(await d.offline.answer('https://api.test/api/qf/translit/1')).toBeNull()
    expect([...d.files.keys()].filter((k) => k.startsWith('kept/'))).toEqual([])
  })
})
