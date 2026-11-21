// «حديث اليوم» inside the app (add-on 0072-add236 §2, 1.3.1): web/src/v2/hadith/day-bundle.ts answers /api/today and
// /api/today/days from files with the Worker's own rule (worker/src/hadith.ts hadithOfDay, daySeq, daySeqIn, dayPos).
// The files here are built from the Worker's config alone (dummy rows), so the rule is compared with no data on disk; the
// files made from data/processed (scripts/ingest/hadith-day-bundle.mjs) are checked when present.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import dayConfig from '../src/config/hadith-day.json'
import dayLangs from '../src/config/hadith-day-langs.json'
import { dayPos, daySeq, daySeqIn, daySeqsIn, humanSeqsIn } from '../src/hadith'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUB = path.join(ROOT, 'web/public/hadith-day')
const N = Number((dayConfig as { tier1_ar: number }).tier1_ar)
const LONG = (dayConfig as { long_seq?: number[] }).long_seq ?? []
const EXCL = (dayConfig as { exclude_seq?: number[] }).exclude_seq ?? []
const DAY = 86_400_000
const START = Date.parse('2026-11-21T12:00:00+03:00')
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } })
const row = (seq: number, lang: string) => ({ id: String(1000 + seq), lang, title: null, text: `${lang}${seq}`, intro: null, attribution: 'a', grade: 'صحيح', explanation: 'e', class: 'sahih', tier: '1', version: 'v', mawquf: false, url: 'u' })
const WITH_FILE = Object.keys(dayLangs.langs).filter((l) => daySeqsIn(l).length)
const arFile = { v: 1, n: N, long: LONG, exclude: EXCL, langs: WITH_FILE, items: Object.fromEntries(Array.from({ length: N }, (_, s) => s).filter((s) => !EXCL.includes(s)).map((s) => [s, row(s, 'ar')])) }
const langFile = (lang: string) => ({ v: 1, lang, seqs: daySeqsIn(lang), tr: Object.fromEntries([...humanSeqsIn(lang)].filter((s) => daySeqsIn(lang).includes(s)).map((s) => [s, row(s, lang)])) })

let native = false
vi.mock('../../web/src/native/platform', () => ({ isNative: () => native }))

describe('the day from the files is the Worker’s day', () => {
  const real = globalThis.fetch
  const calls: string[] = []
  beforeEach(() => {
    calls.length = 0
    vi.resetModules()
    globalThis.fetch = (async (u: string) => {
      calls.push(String(u))
      const m = String(u).match(/^\/hadith-day\/([a-z]+)\.json$/)
      if (!m) return new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })
      return m[1] === 'ar' ? json(arFile) : m[1] === 'zz' ? new Response('', { status: 404 }) : json(langFile(m[1]))
    }) as never
  })
  afterEach(() => {
    globalThis.fetch = real
  })

  it('Arabic and four languages, 500 days: the same hadith and the same «N من M2»', async () => {
    expect(dayLangs.n).toBe(N)
    const { bundledToday } = await import('../../web/src/v2/hadith/day-bundle')
    for (const lang of ['ar', 'en', 'sw', 'ms', 'ha']) {
      for (let d = 0; d < 500; d += 1) {
        const now = START + d * DAY
        const got = await bundledToday(lang, now)
        const own = lang === 'ar' ? null : daySeqIn(lang, now)
        const seq = own ?? daySeq(now, N)
        const tr = lang !== 'ar' && humanSeqsIn(lang).has(seq) && own !== null
        const shown = lang === 'ar' || (own !== null && true)
        expect(got?.hadith?.ar.id ?? null, `${lang} ${d}`).toBe(shown ? String(1000 + seq) : null)
        if (got?.hadith) {
          expect(!!got.hadith.tr, `${lang} ${d} tr`).toBe(tr)
          expect(got.pos, `${lang} ${d} pos`).toEqual(dayPos(lang, now))
        }
      }
    }
    expect(calls.every((c) => c.startsWith('/hadith-day/'))).toBe(true)
  })
  it('the widgets’ days: 60 days, outside Arabic only a day with HadeethEnc’s row in the language', async () => {
    const { bundledDays } = await import('../../web/src/v2/hadith/day-bundle')
    const ar = (await bundledDays(60, 'ar', START))!
    expect(ar.days).toHaveLength(60)
    expect(ar.days.every((x) => x.hadith && !x.hadith.tr)).toBe(true)
    const sw = (await bundledDays(60, 'sw', START))!
    for (const [k, x] of sw.days.entries()) {
      const seq = daySeqIn('sw', START + k * DAY)!
      if (x.hadith) expect(x.hadith.tr?.text).toBe(`sw${seq}`)
      else expect(humanSeqsIn('sw').has(seq)).toBe(false)
    }
  })
  it('a language with no day list is answered here with no hadith, as the Worker does (no request, no server route)', async () => {
    const { bundledToday } = await import('../../web/src/v2/hadith/day-bundle')
    const noList = Object.keys(dayLangs.langs).find((l) => !daySeqsIn(l).length) ?? 'zz'
    const got = await bundledToday(noList, START)
    expect(got?.hadith).toBeNull()
    expect(calls).toEqual(['/hadith-day/ar.json'])
  })
  it('ak ln mos om rn yao: their own file when it is on the device, their lists’ hadiths with HadeethEnc’s row', async () => {
    const { bundledToday } = await import('../../web/src/v2/hadith/day-bundle')
    for (const lang of ['ak', 'ln', 'mos', 'om', 'rn', 'yao']) {
      expect(WITH_FILE, lang).toContain(lang)
      for (let d = 0; d < 120; d++) {
        const got = await bundledToday(lang, START + d * DAY)
        expect(got?.hadith?.tr?.text, `${lang} ${d}`).toBe(`${lang}${daySeqIn(lang, START + d * DAY)}`)
      }
    }
  })
  it('native, the language’s file not on the device yet: the Arabic day’s hadith alone, never the server route', async () => {
    native = true
    globalThis.fetch = (async (u: string) => {
      calls.push(String(u))
      return String(u) === '/hadith-day/ar.json' ? json(arFile) : new Response('', { status: 404 })
    }) as never
    vi.resetModules()
    const { bundledToday, bundledDays } = await import('../../web/src/v2/hadith/day-bundle')
    for (const lang of ['ak', 'ln', 'mos', 'om', 'rn', 'yao']) {
      const got = await bundledToday(lang, START)
      expect(got?.hadith?.ar.id, lang).toBe(String(1000 + daySeq(START, N)))
      expect(got?.hadith?.tr, lang).toBeUndefined()
      expect(await bundledDays(5, lang, START), lang).toBeNull()
    }
    native = false
  })
  it('web, the file not there: null (the server route answers); no file for Arabic: null', async () => {
    const { bundledToday } = await import('../../web/src/v2/hadith/day-bundle')
    globalThis.fetch = (async (u: string) => (String(u) === '/hadith-day/ar.json' ? json(arFile) : new Response('', { status: 404 }))) as never
    expect(await bundledToday('ak', START)).toBeNull()
    globalThis.fetch = (async () => new Response('', { status: 404 })) as never
    vi.resetModules()
    const again = await import('../../web/src/v2/hadith/day-bundle')
    expect(await again.bundledToday('ar', START)).toBeNull()
  })
})

describe.skipIf(!fs.existsSync(path.join(PUB, 'ar.json')))('the generated files', () => {
  it('Arabic: every day hadith but the excluded ones, with its explanation and version; one file per language with its seqs', () => {
    const ar = JSON.parse(fs.readFileSync(path.join(PUB, 'ar.json'), 'utf8'))
    expect(ar.n).toBe(N)
    expect(ar.langs).toEqual(WITH_FILE)
    for (let s = 0; s < N; s++) {
      if (EXCL.includes(s)) continue
      expect(ar.items[s], `seq ${s}`).toBeTruthy()
      expect(ar.items[s].version).toBeTruthy()
      expect(ar.items[s].grade.trim()).toBe('صحيح')
    }
    for (const lang of Object.keys(dayLangs.langs)) {
      const f = path.join(PUB, `${lang}.json`)
      if (!daySeqsIn(lang).length) continue
      const x = JSON.parse(fs.readFileSync(f, 'utf8'))
      expect(x.seqs, lang).toEqual(daySeqsIn(lang))
      expect(Object.keys(x.tr).map(Number).sort((a, b) => a - b), lang).toEqual([...humanSeqsIn(lang)].filter((s) => x.seqs.includes(s)).sort((a, b) => a - b))
    }
  })
})
