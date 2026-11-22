// «الحديث القدسي لليوم» inside the app (add-on 0072-add236 §2, 1.3.1): the card reads the app's own files
// (web/src/v2/home/qudsi/bundle.ts, made by scripts/ingest/qudsi-bundle.mjs) and asks the server only where they are not
// there. The day is the Worker's day (worker/src/qudsi.ts qudsiNumber); the items are the Worker's items (qudsi-text.ts);
// the HadeethEnc rows keep their source and version. The files are generated from data/processed (never committed,
// CLAUDE.md §7), so the tests on them skip where they are absent; the rest runs anywhere.
import fs from 'node:fs'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import cfg from '../src/config/qudsi-day.json'
import { qudsiNumber } from '../src/qudsi'
import { narratorLine, takhrijSaid } from '../src/qudsi-text'
import { bundleNumber } from '../../web/src/v2/home/qudsi/bundle'

const ROOT = path.resolve(import.meta.dirname, '../..')
const PUB = path.join(ROOT, 'web/public/qudsi')
const BOOK = path.join(process.env.DATA_DIR ?? path.join(ROOT, 'data'), 'processed/qudsi-1.3.json')
const DAY = 86_400_000
const EPOCH = Date.parse(`${cfg.epoch}T12:00:00+03:00`)
const riyadh = (t: number) => new Date(t + 3 * 3600_000).toISOString().slice(0, 10)
const langs = cfg.langs as Record<string, number[]>

describe('the day from the files is the Worker’s day', () => {
  it('Arabic and every language, 900 days from the epoch (a cycle and more), the same number', () => {
    for (const lang of ['ar', ...Object.keys(langs), 'xx']) {
      for (let d = -40; d < 860; d++) {
        const t = EPOCH + d * DAY
        expect(bundleNumber(lang, riyadh(t), cfg.m, cfg.epoch, langs[lang] ?? []), `${lang} ${d}`).toBe(qudsiNumber(lang, t))
      }
    }
  })
})

describe('the card reads the bundle first, the server as a fallback only', () => {
  const real = globalThis.fetch
  const calls: string[] = []
  const ar = { v: 1, m: 3, epoch: cfg.epoch, source: { name: 'HadeethEnc', url: 'https://hadeethenc.com', note: '' }, items: [1, 2, 3].map((n) => ({ n, text: `t${n}`, grade: 'صحيح', takhrij: 'رواه مسلم', narrator: null, more: [] })), he: { 2: { id: '9', lang: 'ar', text: 'a', url: 'u' } } }
  const xx = { v: 1, lang: 'xx', numbers: [2], tr: { 2: { id: '9', lang: 'xx', text: 'translated', version: 'v1', url: 'u' } } }
  const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } })
  beforeEach(() => {
    calls.length = 0
    vi.resetModules()
    vi.useFakeTimers()
    vi.setSystemTime(EPOCH + DAY) // the epoch's next day: Arabic number 2
  })
  afterEach(() => {
    globalThis.fetch = real
    vi.useRealTimers()
  })

  it('with the files: no request to /api, Arabic gives the day’s item and Arabic HadeethEnc row', async () => {
    globalThis.fetch = (async (u: string) => {
      calls.push(String(u))
      return String(u) === '/qudsi/ar.json' ? json(ar) : new Response('', { status: 404 })
    }) as never
    const { getQudsiToday } = await import('../../web/src/v2/home/qudsi/api')
    const d = await getQudsiToday('ar')
    expect(d.n).toBe(2)
    expect(d.item?.text).toBe('t2')
    expect(d.he?.ar.id).toBe('9')
    expect(calls.some((c) => c.startsWith('/api/'))).toBe(false)
  })
  it('a language: its own numbers and its translation row; one with no file gives no card and no request', async () => {
    globalThis.fetch = (async (u: string) => {
      calls.push(String(u))
      return String(u) === '/qudsi/ar.json' ? json(ar) : String(u) === '/qudsi/xx.json' ? json(xx) : new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })
    }) as never
    const { getQudsiToday } = await import('../../web/src/v2/home/qudsi/api')
    const d = await getQudsiToday('xx')
    expect(d.n).toBe(2)
    expect(d.he?.tr?.text).toBe('translated')
    const none = await getQudsiToday('zz')
    expect(none.n).toBeNull()
    expect(none.item).toBeNull()
    expect(calls.some((c) => c.startsWith('/api/'))).toBe(false)
  })
  it('without the files (a build with none): the server route answers', async () => {
    globalThis.fetch = (async (u: string) => {
      calls.push(String(u))
      return String(u).startsWith('/api/qudsi/today') ? json({ day: 'd', m: 164, n: 7, item: null, he: null }) : new Response('<html>', { status: 200, headers: { 'content-type': 'text/html' } })
    }) as never
    const { getQudsiToday } = await import('../../web/src/v2/home/qudsi/api')
    expect((await getQudsiToday('ar')).n).toBe(7)
    expect(calls).toContain('/api/qudsi/today?lang=ar')
  })
})

describe.skipIf(!fs.existsSync(path.join(PUB, 'ar.json')) || !fs.existsSync(BOOK))('the generated files', () => {
  const ar = () => JSON.parse(fs.readFileSync(path.join(PUB, 'ar.json'), 'utf8'))
  const book = () => JSON.parse(fs.readFileSync(BOOK, 'utf8')) as { rows: { n: number; text: string; takhrij: string; hadeethenc: { id: string } | null }[] }
  it('164 items by the Worker’s rule, HadeethEnc’s rows whole with their source and version', () => {
    const a = ar()
    expect(a.m).toBe(164)
    expect(a.items).toHaveLength(164)
    expect(a.source.name).toBe('HadeethEnc')
    for (const r of book().rows) {
      const it = a.items[r.n - 1]
      expect(it.n).toBe(r.n)
      expect(it.text).toBe(r.text)
      // add-on 0072-add240 §2: HadeethEnc's own attribution where it matches the hadith, else the key words, else nothing
      if (r.hadeethenc) expect(typeof it.takhrij).toBe('string')
      else expect(it.takhrij).toBe(takhrijSaid(r.takhrij))
      expect(it.narrator).toBe(narratorLine(r.text))
      if (r.hadeethenc) {
        expect(a.he[r.n].id).toBe(r.hadeethenc.id)
        expect(a.he[r.n].version).toBeTruthy()
      } else expect(a.he[r.n]).toBeUndefined()
    }
  })
  it('every language file: exactly the config’s numbers, each with a translation row that has text, its version and attribution kept', () => {
    for (const [lang, ns] of Object.entries(langs)) {
      const f = path.join(PUB, `${lang}.json`)
      if (!ns.length) continue
      expect(fs.existsSync(f), lang).toBe(true)
      const x = JSON.parse(fs.readFileSync(f, 'utf8'))
      expect(x.numbers, lang).toEqual(ns)
      for (const n of ns) {
        expect(x.tr[n].text.trim(), `${lang} ${n}`).not.toBe('')
        expect(x.tr[n].lang).toBe(lang)
        expect(x.tr[n].version, `${lang} ${n}`).toBeTruthy()
      }
    }
  })
  it('stays small: under 8 MB all together, the Arabic file under 1 MB', () => {
    const sizes = fs.readdirSync(PUB).map((f) => fs.statSync(path.join(PUB, f)).size)
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(8_000_000)
    expect(fs.statSync(path.join(PUB, 'ar.json')).size).toBeLessThan(1_000_000)
  })
})
