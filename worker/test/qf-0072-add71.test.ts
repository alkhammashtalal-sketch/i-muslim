// Add-on 0072-add71: Quran Foundation (source ك) for the ten reciters and the QCF V2 pages, through the worker only,
// behind the flag QF_EXTRAS (off by default). QF is mocked from the response shapes in its documentation (read
// 1 November 2026; no keys here): /resources/chapter_reciters, /chapter_recitations/{id}/{sura}?segments=true,
// /resources/snapshots/chapter_recitations/{id}, /verses/by_page/{n}.
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/index'
import { resetToken } from '../src/qf'
import { checkSura, handleQfExtras, QF_READ_BASE, resolveTen, toTiming, type ExtrasConfig } from '../src/qf-extras'
import config from '../src/config/qf-extras.json'
import { linesOf, matchPage, matchSura, type QcfWord } from '../../web/src/quran/qcf-match'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const KEYS = { QF_CLIENT_ID: 'id-test', QF_CLIENT_SECRET: 'secret-test' }
const ON = { ...KEYS, QF_EXTRAS: 'on' } as Env
const CFG = { ...(config as ExtrasConfig), passed: [10, 20] } as ExtrasConfig

const RECITERS = [
  { id: 10, name: 'Saud Al-Shuraim', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
  { id: 20, name: 'Mahmoud Khalil Al-Husary', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
  { id: 21, name: 'Mahmoud Khalil Al-Husary', style: { name: 'Mujawwad' }, qirat: { name: 'Hafs' } },
  { id: 30, name: 'Mohamed Siddiq al-Minshawi', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
  { id: 31, name: 'Mohamed Siddiq al-Minshawi', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
  { id: 40, name: 'Mishari Rashid al-`Afasy', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
]
// Al-Fatiha's seven ayat, contiguous, with word segments.
const fatiha = (gap = 0) =>
  Array.from({ length: 7 }, (_, i) => ({ verse_key: `1:${i + 1}`, timestamp_from: i * 5000 - (i ? gap : 0), timestamp_to: i * 5000 + 4990, duration: 4990, segments: [[1, i * 5000, i * 5000 + 900], [2, i * 5000 + 900, i * 5000 + 1800]] }))

function fakeQf(o: { audioUrl?: string; gap?: number; snapshot?: number } = {}) {
  const calls: string[] = []
  const fetcher = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    calls.push(url)
    if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
    if (url.includes('/resources/chapter_reciters')) return new Response(JSON.stringify({ reciters: RECITERS }))
    const rec = url.match(/\/chapter_recitations\/(\d+)\/(\d+)\?segments=true$/)
    if (rec)
      return new Response(
        JSON.stringify({ audio_file: { id: 1, chapter_id: 1, file_size: 710784, format: 'mp3', audio_url: o.audioUrl ?? 'https://download.quranicaudio.com/qdc/shuraim/murattal/1.mp3', timestamps: fatiha(o.gap) } }),
      )
    if (url.includes('/resources/snapshots/chapter_recitations/')) {
      if (o.snapshot === 404) return new Response(JSON.stringify({ type: 'not_found' }), { status: 404 })
      return new Response(
        JSON.stringify({
          resource_group: 'chapter_recitations',
          resource_id: 10,
          sync_sequence: 98234,
          records: [
            { record_type: 'chapter_audio_file', id: 2001, audio_recitation_id: 10, chapter_id: 1, audio_url: 'https://download.quranicaudio.com/qdc/shuraim/murattal/1.mp3', file_size: 710784 },
            { record_type: 'chapter_audio_file', id: 2002, audio_recitation_id: 10, chapter_id: 2, audio_url: 'https://elsewhere.example/2.mp3' },
            ...fatiha().map((t, i) => ({ record_type: 'audio_segment', id: 3001 + i, audio_file_id: 2001, chapter_id: 1, verse_id: i + 1, verse_number: i + 1, ...t })),
          ],
        }),
      )
    }
    if (url.includes('/verses/by_page/1?')) {
      const v1 = url.includes('mushaf=2') && url.includes('code_v1')
      const code = v1 ? 'code_v1' : 'code_v2'
      const base = v1 ? 0xfb51 : 0xfc41
      const words = (v: number, n: number) => [
        // V1 (mushaf=2) answers code_v1 only, V2 code_v2 only: what the route reads is what it asked for.
        ...Array.from({ length: n }, (_, i) => ({ position: i + 1, char_type_name: 'word', [code]: String.fromCodePoint(base + v * 10 + i), line_number: v + 1, page_number: 1, text_uthmani: `w${v}${i}`, text_qpc_hafs: `q${v}${i}` })),
        { position: n + 1, char_type_name: 'end', [code]: String.fromCodePoint(base + v * 10 + n), line_number: v + 1, page_number: 1, text_uthmani: '١', text_qpc_hafs: '١' },
      ]
      return new Response(JSON.stringify({ verses: [{ verse_key: '1:1', words: words(1, 4) }, { verse_key: '1:2', words: words(2, 4) }], pagination: { next_page: null } }))
    }
    return new Response('{}', { status: 404 })
  })
  return { fetcher: fetcher as unknown as typeof fetch, calls }
}

const get = (p: string, env: Env, f: typeof fetch, cfg: ExtrasConfig = CFG) => handleQfExtras(new Request(`https://x${p}`), env, new URL(`https://x${p}`), f, cfg)
const ROUTES = ['/api/qf/extras', '/api/qf/reciters', '/api/qf/recitation/10/1', '/api/qf/sync/10?suras=1', '/api/qf/page/1']

beforeEach(() => resetToken())

describe('the flag, off by default: nothing changes', () => {
  for (const [label, env] of [
    ['unset (the default, and every environment today)', { ...KEYS }],
    ['"off"', { ...KEYS, QF_EXTRAS: 'off' }],
  ] as const)
    it(`${label}: every route answers 404 "off" and asks Quran Foundation nothing`, async () => {
      const q = fakeQf()
      for (const p of ROUTES) {
        const r = (await get(p, env as Env, q.fetcher))!
        expect(r.status, p).toBe(404)
        expect(await r.json()).toEqual({ ok: false, error: 'off' })
        expect(r.headers.get('cache-control')).toBe('no-store')
      }
      expect(q.calls).toEqual([])
    })

  it('on but without the keys: 503 not_configured (a fault: the app keeps its downloads), nothing asked', async () => {
    const q = fakeQf()
    for (const p of ROUTES) expect((await get(p, { QF_EXTRAS: 'on' } as Env, q.fetcher))!.status, p).toBe(503)
    expect(q.calls).toEqual([])
  })

  it('the worker leaves other paths to the existing QF routes (transliteration, Ibn Kathir)', async () => {
    expect(await get('/api/qf/translit/1', ON, fakeQf().fetcher)).toBeNull()
    expect(await get('/api/qf/katheer-en/1/1', ON, fakeQf().fetcher)).toBeNull()
  })

  it('no QF_EXTRAS in wrangler.jsonc (a var would clash with the secret that turns it on, and next stays off)', () => {
    expect(read('worker/wrangler.jsonc')).not.toMatch(/QF_EXTRAS|QF_SYNC/)
  })
})

describe('the flag on: they appear', () => {
  it('/api/qf/extras says so, with the sync only when QF_SYNC is on', async () => {
    expect(await (await get('/api/qf/extras', ON, fakeQf().fetcher))!.json()).toEqual({ reciters: true, pages: true, sync: false })
    expect(await (await get('/api/qf/extras', { ...ON, QF_SYNC: 'on' } as Env, fakeQf().fetcher))!.json()).toEqual({ reciters: true, pages: true, sync: true })
  })

  it('the reciters: only the ten, matched once each (Hafs murattal), and only those whose timings passed', async () => {
    const r = (await get('/api/qf/reciters', ON, fakeQf().fetcher))!
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe(`public, max-age=${3 * 86400}`)
    const j = (await r.json()) as { reciters: { read: number; qf: number; mp3quran: number; name: { ar: string; en: string }; suras: number[]; offline?: boolean }[]; candidates: { qf: number }[]; source: { name: string } }
    expect(j.reciters.map((x) => [x.qf, x.read, x.mp3quran, x.name.ar])).toEqual([
      [10, QF_READ_BASE + 10, 31, 'سعود الشريم'],
      [20, QF_READ_BASE + 20, 118, 'محمود خليل الحصري'],
    ])
    expect(j.reciters[0].suras).toHaveLength(114)
    // Whether they download is not in this cached answer (it would lag QF_SYNC by the cache): /api/qf/extras says it.
    expect(j.reciters[0].offline).toBeUndefined()
    // al-Minshawi matches twice: left out; al-Afasy is not one of the ten.
    expect(j.candidates.map((x) => x.qf)).toEqual([10, 20])
    expect(j.source.name).toBe('Quran Foundation')
  })

  it('none of the ten listed until the timing check has written `passed` (the repository has only «المعلّم»\'s 12, 4 Nov)', async () => {
    expect((config as ExtrasConfig).passed).toEqual([12])
    const j = (await (await get('/api/qf/reciters', ON, fakeQf().fetcher, config as ExtrasConfig))!.json()) as { reciters: unknown[] }
    expect(j.reciters).toEqual([])
  })

  it('a set `qf` wins over the name', () => {
    const cfg = { ...CFG, reciters: CFG.reciters.map((r) => (r.mp3quran === 112 ? { ...r, qf: 31 } : r)) } as ExtrasConfig
    expect(resolveTen(RECITERS, cfg).find((r) => r.mp3quran === 112)?.qf).toBe(31)
  })

  it('a sura: the app\'s timing shape, with the word segments, from the worker', async () => {
    const r = (await get('/api/qf/recitation/10/1', ON, fakeQf().fetcher))!
    expect(r.status).toBe(200)
    const j = (await r.json()) as { sura: number; read: number; audio: string; ayat: number[][]; words: Record<string, number[][]>; bytes: number }
    expect(j.sura).toBe(1)
    expect(j.read).toBe(QF_READ_BASE + 10)
    expect(j.audio).toMatch(/^https:\/\/download\.quranicaudio\.com\//)
    expect(j.ayat[0]).toEqual([1, 0, 4990])
    expect(j.ayat).toHaveLength(7)
    expect(j.words['1']).toEqual([[1, 0, 900], [2, 900, 1800]])
    expect(j.bytes).toBe(710784)
  })

  it('a sura failing the checks is refused with its reasons (the negative gap that dropped al-Shuraim)', async () => {
    const r = (await get('/api/qf/recitation/10/1', ON, fakeQf({ gap: 19 }).fetcher))!
    expect(r.status).toBe(422)
    const j = (await r.json()) as { error: string; problems: string[] }
    expect(j.error).toBe('timing_check')
    expect(j.problems[0]).toBe('ayah 2: negative gap -9 ms')
  })

  it('an audio host outside the CSP is refused', async () => {
    const r = (await get('/api/qf/recitation/10/1', ON, fakeQf({ audioUrl: 'https://cdn.other.example/1.mp3' }).fetcher))!
    expect(r.status).toBe(422)
    expect(((await r.json()) as { error: string }).error).toBe('audio_origin')
  })

  it('a reciter not among the ten: 404', async () => {
    expect((await get('/api/qf/recitation/40/1', ON, fakeQf().fetcher))!.status).toBe(404)
  })

  it('a page: its words with glyph code, line and both texts', async () => {
    const r = (await get('/api/qf/page/1', ON, fakeQf().fetcher))!
    expect(r.status).toBe(200)
    const j = (await r.json()) as { page: number; words: QcfWord[]; font: string }
    expect(j.font).toBe('v2')
    expect(j.words).toHaveLength(10)
    expect(j.words[0]).toEqual({ s: 1, a: 1, p: 1, t: 'word', c: 'ﱋ', l: 2, u: 'w10', q: 'q10' })
    expect((await get('/api/qf/page/605', ON, fakeQf().fetcher))!.status).toBe(404)
  })

  it('the 1405 print (add129 §1): ?v=1 asks QF for code_v1 on Mushaf 2 and answers font v1; any other v is V2', async () => {
    const q = fakeQf()
    const r = (await get('/api/qf/page/1?v=1', ON, q.fetcher))!
    expect(r.status).toBe(200)
    const j = (await r.json()) as { words: QcfWord[]; font: string }
    expect(j.font).toBe('v1')
    expect(j.words[0]).toEqual({ s: 1, a: 1, p: 1, t: 'word', c: String.fromCodePoint(0xfb51 + 10), l: 2, u: 'w10', q: 'q10' })
    expect(q.calls.some((u) => u.includes('/verses/by_page/1?') && u.includes('word_fields=code_v1,') && u.includes('mushaf=2'))).toBe(true)
    const v2 = (await (await get('/api/qf/page/1?v=9', ON, fakeQf().fetcher))!.json()) as { words: QcfWord[]; font: string }
    expect(v2.font).toBe('v2')
    expect(v2.words[0].c).toBe('ﱋ')
  })

  it('the page cache keys (4 Nov): the path alone for V2, «?font=v1» for 1405, never the old ?v=1 entries', async () => {
    const keys: string[] = []
    const store = new Map<string, Response>()
    const g = globalThis as { caches?: unknown }
    const before = g.caches
    g.caches = { default: { match: async (k: Request) => store.get(k.url)?.clone(), put: async (k: Request, r: Response) => { keys.push(k.url); store.set(k.url, r) } } }
    try {
      // an old V2 answer cached under ?v=1 by the route before 065aff38 is not read
      store.set('https://x/api/qf/page/1?v=1', new Response(JSON.stringify({ font: 'v2' })))
      const j = (await (await get('/api/qf/page/1?v=1', ON, fakeQf().fetcher))!.json()) as { font: string }
      expect(j.font).toBe('v1')
      await get('/api/qf/page/1?v=1&x=2', ON, fakeQf().fetcher)
      await get('/api/qf/page/1?v=9', ON, fakeQf().fetcher)
      expect(keys.map((k) => new URL(k).pathname + new URL(k).search)).toEqual(['/api/qf/page/1?font=v1', '/api/qf/page/1'])
    } finally {
      g.caches = before
    }
  })
})

describe('Content Sync (QF_SYNC), the only way to keep their audio offline', () => {
  const SYNC = { ...ON, QF_SYNC: 'on' } as Env
  it('off: 404 sync_off, nothing asked', async () => {
    const q = fakeQf()
    const r = (await get('/api/qf/sync/10?suras=1', ON, q.fetcher))!
    expect(r.status).toBe(404)
    expect(((await r.json()) as { error: string }).error).toBe('sync_off')
    expect(q.calls).toEqual([])
  })
  it('on: the snapshot\'s file list (hosts outside the CSP left out) and the timings asked for, checked', async () => {
    const q = fakeQf()
    const r = (await get('/api/qf/sync/10?suras=1,2', SYNC, q.fetcher))!
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store')
    const j = (await r.json()) as { files: { sura: number; id: number; url: string; bytes: number }[]; timings: Record<string, { ayat: number[][] }>; resource: unknown; sync_sequence: number }
    expect(j.files).toEqual([{ sura: 1, id: 2001, url: 'https://download.quranicaudio.com/qdc/shuraim/murattal/1.mp3', bytes: 710784 }])
    expect(Object.keys(j.timings)).toEqual(['1'])
    expect(j.timings['1'].ayat).toHaveLength(7)
    expect(j.resource).toEqual({ group: 'chapter_recitations', id: 10 })
    expect(j.sync_sequence).toBe(98234)
    expect(q.calls.filter((u) => u.includes('/resources/snapshots/chapter_recitations/10'))).toHaveLength(1)
  })
  it('a resource no longer public: 404 gone (the app removes its copy)', async () => {
    const r = (await get('/api/qf/sync/10?suras=1', SYNC, fakeQf({ snapshot: 404 }).fetcher))!
    expect(r.status).toBe(404)
    expect(((await r.json()) as { error: string }).error).toBe('gone')
  })
  it('only a reciter that passed', async () => {
    expect((await get('/api/qf/sync/30?suras=1', SYNC, fakeQf().fetcher))!.status).toBe(404)
  })
})

describe('the timing checks are those of scripts/ingest/recitation-timing.mjs', () => {
  it('the same four checks, word for word', () => {
    const src = read('scripts/ingest/recitation-timing.mjs')
    for (const line of [
      'if (ayat.length !== counts.get(n)) problems.push(`${ayat.length} timed ayat, D1 has ${counts.get(n)}`)',
      "if (a !== i + 1) problems.push(`ayah ${a} at position ${i + 1}`)",
      'if (!(s < e)) problems.push(`ayah ${a}: start ${s} ≥ end ${e}`)',
      "if (i && s < ayat[i - 1][1]) problems.push(`ayah ${a}: start before the previous ayah's`)",
      'if (i && s < ayat[i - 1][2]) problems.push(`ayah ${a}: negative gap ${s - ayat[i - 1][2]} ms`)',
    ])
      expect(src).toContain(line)
  })
  it('passes a clean sura; names each failure', () => {
    expect(checkSura(toTiming(1, fatiha()).ayat, 7)).toEqual([])
    expect(checkSura(toTiming(1, fatiha()).ayat.slice(0, 6), 7)).toEqual(['6 timed ayat, D1 has 7'])
    expect(checkSura([[1, 0, 10], [2, 5, 20]], 2)).toEqual(['ayah 2: negative gap -5 ms'])
    expect(checkSura([[1, 10, 10]], 1)).toEqual(['ayah 1: start 10 ≥ end 10'])
  })
})

describe('the QCF page check: letter for letter with the Complex', () => {
  const W = (a: number, p: number, q: string, t = 'word', l = 2): QcfWord => ({ s: 2, a, p, t, c: String.fromCodePoint(0xfc00 + a * 20 + p), l, u: null, q })
  const complex = (s: number, a: number) => (s === 2 ? ({ 1: ['الٓمٓ'], 2: ['ذَٰلِكَ', 'ٱلۡكِتَٰبُ', 'لَا'] } as Record<number, string[]>)[a] ?? null : null)
  const page = [W(1, 1, 'الٓمٓ'), W(1, 2, '١', 'end'), W(2, 1, 'ذَٰلِكَ', 'word', 3), W(2, 2, 'ٱلۡكِتَٰبُ', 'word', 3), W(2, 3, 'لَا', 'word', 3), W(2, 4, '٢', 'end', 3)]
  it('every word equal: the page is drawn', () => {
    const m = matchPage(page, complex)
    expect(m).toMatchObject({ ok: true, words: 4, matched: 4, mismatches: [] })
  })
  it('one code point off (a sukun of another form): the whole page keeps the Complex\'s text', () => {
    const off = page.map((w) => (w.a === 2 && w.p === 2 ? { ...w, q: 'ٱلْكِتَٰبُ', u: 'ٱلْكِتَٰبُ' } : w))
    const m = matchPage(off, complex)
    expect(m.ok).toBe(false)
    expect(m.mismatches).toEqual([{ key: '2:2', p: 2, qf: 'ٱلْكِتَٰبُ', complex: 'ٱلۡكِتَٰبُ' }])
  })
  it('a word missing in the middle, or an ayah ending short: not drawn', () => {
    expect(matchPage(page.filter((w) => !(w.a === 2 && w.p === 2)), complex).ok).toBe(false)
    expect(matchPage(page.filter((w) => !(w.a === 2 && w.p === 3)), complex).ok).toBe(false)
  })
  it('text_uthmani counts as well as text_qpc_hafs; an ayah the Complex lacks does not', () => {
    expect(matchPage([{ ...page[0], q: 'x', u: 'الٓمٓ' }, page[1]], complex).ok).toBe(true)
    expect(matchPage([{ ...page[0], a: 9 }], complex).ok).toBe(false)
    expect(matchPage([], complex).ok).toBe(false)
  })
  it('a pause or other row of its own fails the page (it would be drawn unchecked)', () => {
    expect(matchPage([...page, { ...page[0], p: 9, t: 'pause' }], complex).ok).toBe(false)
  })
  it('the whole sura over its pages: every ayah, every word once, one end each, or nothing is drawn', () => {
    const two = [W(1, 1, 'الٓمٓ'), W(1, 2, '١', 'end'), W(2, 1, 'ذَٰلِكَ')]
    const next = [W(2, 2, 'ٱلۡكِتَٰبُ', 'word', 1), W(2, 3, 'لَا', 'word', 1), W(2, 4, '٢', 'end', 1)]
    expect(matchSura([...two, ...next], 2, 2, complex)).toEqual({ ok: true, problems: [] })
    // An ayah split over two pages, its second page missing: not drawn (nothing twice, nothing lost).
    expect(matchSura(two, 2, 2, complex).ok).toBe(false)
    // A whole ayah missing, or its first word missing, or a word twice.
    expect(matchSura(next, 2, 2, complex).ok).toBe(false)
    expect(matchSura([...two.filter((w) => !(w.a === 2 && w.p === 1)), ...next], 2, 2, complex).ok).toBe(false)
    expect(matchSura([...two, ...next, W(2, 3, 'لَا', 'word', 1)], 2, 2, complex).ok).toBe(false)
    expect(matchSura([...two, ...next, W(3, 1, 'x')], 2, 2, complex).ok).toBe(false)
  })
  it('lines: one sura\'s words by line, in order', () => {
    expect(linesOf(page, 2).map((l) => [l.line, l.words.length])).toEqual([[2, 2], [3, 4]])
    expect(linesOf(page, 3)).toEqual([])
  })
})

describe('the app side', () => {
  it('the app never calls Quran Foundation\'s API, no key in web/src, and their font CDN only from mushaf/cdn.ts (Talal, 5 Nov 2026)', () => {
    const files: string[] = []
    const walk = (d: string) => {
      for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
        const p = `${d}/${e.name}`
        if (e.isDirectory()) walk(p)
        else if (/\.(ts|tsx)$/.test(e.name)) files.push(p)
      }
    }
    walk('web/src')
    for (const f of files) {
      const s = read(f)
      expect(s, f).not.toMatch(/apis(-prelive)?\.quran\.foundation|oauth2\.quran\.foundation|QF_CLIENT/)
      if (f !== 'web/src/quran/mushaf/cdn.ts') expect(s, f).not.toMatch(/verses\.quran\.foundation/)
    }
  })
  it('the CSP lets the QF audio host play and download, the same on the static files and the API', () => {
    expect(read('web/public/_headers')).toContain("media-src 'self' blob: https://cdn.mp3quran.net https://download.quranicaudio.com; connect-src 'self' https://cdn.mp3quran.net https://download.quranicaudio.com https://verses.quran.foundation https://api.open-meteo.com https://air-quality-api.open-meteo.com;")
    for (const o of (config as ExtrasConfig).audioOrigins) expect(read('worker/src/security.ts')).toContain(o)
  })
  it('the QCF fonts are out of git, out of the precache, and out of every build (Talal, 5 Nov 2026: optional downloads)', () => {
    expect(read('web/.gitignore')).toMatch(/^public\/qcf\/$/m)
    const vite = read('web/vite.config.ts')
    expect(vite).toContain("globIgnores: ['**/qcf/**'")
    expect(vite).toContain("fs.rmSync(path.resolve(outDir, 'qcf'), { recursive: true, force: true })")
    expect(vite).toContain('noPageFonts,')
    expect(vite).not.toContain('QCF_IN_APP')
  })
  it('the sources page shows Quran Foundation\'s row only while the extras are on', () => {
    const src = JSON.parse(read('data/sources.json')) as { sources: { id: string; flag?: string; site?: string }[] }
    const qf = src.sources.find((s) => s.id === 'qf')!
    expect(qf.flag).toBe('qf')
    expect(qf.site).toBe('https://quran.foundation')
    expect(read('web/src/v2/sources/Sources.tsx')).toContain("x.flag !== 'qf' || qf.reciters || qf.pages")
  })
  it('downloads of a QF reciter go through Content Sync only, and are synced again within the week', () => {
    const d = read('web/src/quran/downloads.ts')
    expect(d).toContain("api(`/api/qf/sync/${qfId(read)}?suras=${suras.join(',')}`)")
    expect(d).toContain('export const RESYNC_MS = 6 * 86_400_000')
    expect(read('web/src/App.tsx')).toContain("window.addEventListener('online', run)")
  })
})

describe('Content Sync «mushaf_word» rows as next sends them (add-on 0072-add150 §1, 6 Nov 2026)', () => {
  it('the verse id gives the ayah; the glyph code is `text` only when it is glyphs; an Uthmani `text` is no code', async () => {
    const { ayahOfVerseId, syncWord } = await import('../src/qf-extras')
    expect(ayahOfVerseId(1)).toEqual([1, 1])
    expect(ayahOfVerseId(7)).toEqual([1, 7])
    expect(ayahOfVerseId(8)).toEqual([2, 1])
    expect(ayahOfVerseId(262)).toEqual([2, 255])
    expect(ayahOfVerseId(6236)).toEqual([114, 6])
    expect(ayahOfVerseId(0)).toBeNull()
    expect(ayahOfVerseId(6237)).toBeNull()
    const row = { id: 1, mushaf_id: 1, word_id: 1, verse_id: 8, text: 'ﱁ', char_type_id: 1, char_type_name: 'word', page_number: 2, line_number: 2, position_in_verse: 1, position_in_line: 1, position_in_page: 1, record_type: 'mushaf_word' }
    expect(syncWord(row, 'v2')).toEqual({ page: 2, s: 2, a: 1, p: 1, t: 'word', c: 'ﱁ', l: 2, u: null, q: null })
    expect(syncWord({ ...row, text: 'الٓمٓ' }, 'v2')).toBeNull()
    // a word of two glyphs with a space, as QF's verses API gives its code_v2 (38:21 on page 454)
    expect(syncWord({ ...row, text: '\uFC64 \uFC65' }, 'v2')?.c).toBe('\uFC64 \uFC65')
    expect(syncWord({ ...row, text: ' ' }, 'v2')).toBeNull()
    expect(syncWord({ ...row, verse_id: 9999 }, 'v2')).toBeNull()
  })
})
