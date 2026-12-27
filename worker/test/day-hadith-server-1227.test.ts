// «حديث اليوم» outside Arabic in the apps (the independent review of 27 December 2026): the language's own file never reached
// a phone (the server answered with its page, and closed the path to the apps), the app then answered with the Arabic alone,
// and the card, which shows no Arabic alone outside Arabic, was not there: none of the next sixty days in English. Held here:
// the app asks the server's route while the file is not on the device, and a deploy goes out with the files or not at all.
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const json = (o: unknown) => new Response(JSON.stringify(o), { status: 200, headers: { 'content-type': 'application/json' } })
const page = () => new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } })
const row = (id: string, lang: string) => ({ id, lang, title: null, text: `${lang} ${id}`, intro: null, attribution: 'a', grade: 'صحيح', explanation: null, class: 'sahih', tier: '1', version: '1', mawquf: false, url: 'u' })
const AR = { v: 1, n: 3, long: [], exclude: [], langs: ['en'], items: Object.fromEntries([0, 1, 2].map((s) => [s, row(`a${s}`, 'ar')])) }
const EN = { v: 1, lang: 'en', seqs: [0, 1, 2], tr: Object.fromEntries([0, 1, 2].map((s) => [s, row(`a${s}`, 'en')])) }
const SERVER = { day: '2026-12-27', hadith: { ar: row('s', 'ar'), tr: row('s', 'en') }, pos: { n: 1, m: 3 } }

vi.mock('../../web/src/native/platform', () => ({ isNative: () => true, isAndroid: () => false, platform: () => 'ios' }))

describe('the day’s hadith in the app, the language’s file not on the device', () => {
  let asked: string[]
  let server: () => Response | Promise<Response>
  let own: () => Response
  beforeEach(() => {
    vi.resetModules()
    asked = []
    server = () => json(SERVER)
    own = page
    vi.stubGlobal('fetch', async (u: string) => {
      asked.push(String(u))
      if (u === '/hadith-day/ar.json') return json(AR)
      return String(u).startsWith('/hadith-day/') ? own() : server()
    })
  })
  afterEach(() => void vi.unstubAllGlobals())
  const today = async (lang: string) => (await import('../../web/src/v2/hadith/api')).getToday(lang)

  it('is the server’s, with its text in the language', async () => {
    const t = await today('en')
    expect(t.hadith?.tr?.text).toBe('en s')
    expect(t.pos).toEqual({ n: 1, m: 3 })
    expect(asked.at(-1)).toMatch(/\/api\/today\?lang=en$/)
  })
  it('without a connection, or a server that fails, is the Arabic of the app’s own file; and is asked again when it is back', async () => {
    for (const down of [() => Promise.reject(new TypeError('no connection')), () => new Response('', { status: 503 })]) {
      vi.resetModules()
      server = down
      const t = await today('en')
      expect(t.hadith?.ar.text).toMatch(/^ar a\d$/)
      expect(t.hadith?.tr).toBeUndefined()
      server = () => json(SERVER)
      expect((await today('en')).hadith?.tr?.text).toBe('en s')
    }
  })
  it('once the file is on the device, and in Arabic, nothing is asked of the server', async () => {
    own = () => json(EN)
    expect((await today('en')).hadith?.tr?.text).toMatch(/^en a\d$/)
    expect((await today('ar')).hadith?.ar.text).toMatch(/^ar a\d$/)
    expect(asked.filter((u) => u.includes('/api/'))).toEqual([])
  })
})

describe('the files on the server', () => {
  it('are open to the apps, whose own origin is not the server’s', () => {
    const block = read('web/public/_headers').split(/\n(?=\S)/).find((b) => b.startsWith('/hadith-day/*\n')) ?? ''
    expect(block).toMatch(/Access-Control-Allow-Origin: \*/)
  })
  it('are in a build or the check says which are not', () => {
    const run = (files: Record<string, unknown> | null) => {
      const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'day-files-'))
      if (files) fs.mkdirSync(path.join(dist, 'hadith-day'))
      for (const [n, c] of Object.entries(files ?? {})) fs.writeFileSync(path.join(dist, 'hadith-day', `${n}.json`), typeof c === 'string' ? c : JSON.stringify(c))
      const r = spawnSync('node', [path.join(ROOT, 'web/scripts/day-files-check.mjs'), dist], { encoding: 'utf8' })
      fs.rmSync(dist, { recursive: true, force: true })
      return { code: r.status, said: r.stderr + r.stdout }
    }
    expect(run({ ar: AR, en: EN })).toMatchObject({ code: 0 })
    expect(run(null).code).toBe(1)
    expect(run({ ar: AR })).toMatchObject({ code: 1, said: expect.stringContaining('en') })
    expect(run({ ar: AR, en: '<!doctype html>' }).code).toBe(1)
    expect(run({ ar: AR, en: { ...EN, tr: {} } }).code).toBe(1)
    expect(run({ ar: { ...AR, langs: [] } }).code).toBe(1)
  })
  it('are made by deploy.sh from the main folder’s data before the build, looked for in it, and asked of the server after', () => {
    const sh = read('scripts/deploy.sh')
    const at = (s: string) => {
      const i = sh.indexOf(s)
      expect(i, s).toBeGreaterThan(0)
      return i
    }
    const order = [at('DAY_DATA="${DATA_DIR:-$MAIN/data}"'), at('not deployed (DATA_DIR='), at('DATA_DIR="$DAY_DATA" node scripts/ingest/hadith-day-bundle.mjs'), at('(cd "$WT/web" && npm run build)'), at('day-files-check.mjs" "$WT/web/dist"'), at('"$WR" deploy --env'), at('DAY_FILES="$DAY_FILES" bash "$ROOT/scripts/smoke-next.sh"')]
    expect(order).toEqual([...order].sort((a, b) => a - b))
    expect(read('scripts/smoke-next.sh')).toMatch(/access-control-allow-origin: \\\*/)
  })
})
