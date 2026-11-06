// The reader's three checks of 4 November (relay/w1/0072-review-queue/reader-build/packaging-assessment.md §4, §6):
// 1. every page font's SHA-256 against the app's own manifest before it is shown (web/src/quran/mushaf/font-verify.ts);
// 2. the ayah-end row's number against the ayah (web/src/quran/qcf-match.ts), since the end mark is QF's glyph;
// 3. al-Husary's Muallim (QF 12) for «المعلّم», off until his timings pass (worker/src/config/qf-extras.json).
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import config from '../src/config/qf-extras.json'
import { handleQfExtras, QF_READ_BASE, resolveMuallim, resolveTen, type ExtrasConfig } from '../src/qf-extras'
import type { Env } from '../src/index'
import { arabicIndic, checkPrintPage, endNumberOk, matchPage, type QcfWord } from '../../web/src/quran/qcf-match'
import { checkFontBytes, expectedDigest, fontManifest, parseManifest, PAGES, resetFontManifests, sha256, verifiedFontBytes } from '../../web/src/quran/mushaf/font-verify'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const buf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
const digest = (b: Buffer) => crypto.createHash('sha256').update(b).digest()

describe('the page fonts\' manifest, inside the app (font-sha256/<v>.json)', () => {
  for (const v of ['v1', 'v2', 'v4'] as const) {
    it(`${v}: 604 full SHA-256 digests, none empty, none repeated`, () => {
      const m = JSON.parse(read(`web/src/quran/mushaf/font-sha256/${v}.json`))
      const b = parseManifest(m, v)!
      expect(b).not.toBeNull()
      expect(b.length).toBe(604 * 32)
      const hexes = Array.from({ length: PAGES }, (_, i) => Buffer.from(expectedDigest(b, i + 1)!).toString('hex'))
      expect(hexes.every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true)
      expect(new Set(hexes).size).toBe(604)
      expect(expectedDigest(b, 0)).toBeNull()
      expect(expectedDigest(b, 605)).toBeNull()
    })
    // Where the fonts are here (web/public/qcf, outside git, scripts/qf/mushaf-assets.mjs), they are what it pins.
    it.skipIf(!fs.existsSync(path.join(ROOT, `web/public/qcf/${v}/p604.woff2`)))(`${v}: the fonts in web/public/qcf are the manifest's, byte for byte`, () => {
      const b = parseManifest(JSON.parse(read(`web/src/quran/mushaf/font-sha256/${v}.json`)), v)!
      const idx = JSON.parse(read(`web/public/qcf/${v}/index.json`))
      for (const p of [1, 2, 50, 300, 604]) {
        const f = fs.readFileSync(path.join(ROOT, `web/public/qcf/${v}/p${p}.woff2`))
        expect(Buffer.from(expectedDigest(b, p)!).equals(digest(f))).toBe(true)
        // The index records the full digest and the size (no longer 16 hex digits).
        expect(idx.sha256[p]).toBe(digest(f).toString('hex'))
        expect(idx.sizes[p]).toBe(f.length)
      }
    })
  }
  it('a malformed manifest is no manifest', () => {
    expect(parseManifest(null, 'v4')).toBeNull()
    expect(parseManifest({ font: 'v2', pages: 604, sha256: Buffer.alloc(604 * 32, 1).toString('base64') }, 'v4')).toBeNull()
    expect(parseManifest({ font: 'v4', pages: 604, sha256: Buffer.alloc(603 * 32, 1).toString('base64') }, 'v4')).toBeNull()
    expect(parseManifest({ font: 'v4', pages: 604, sha256: '%%%' }, 'v4')).toBeNull()
    // An all-zero entry is a missing entry.
    const z = Buffer.alloc(604 * 32, 1)
    z.fill(0, 32 * 9, 32 * 10)
    expect(expectedDigest(parseManifest({ font: 'v4', pages: 604, sha256: z.toString('base64') }, 'v4'), 10)).toBeNull()
  })
  it('the script writes the full digest and the size, and an import of it runs nothing', () => {
    const src = read('scripts/qf/mushaf-assets.mjs')
    expect(src).toContain('sha[p] = sha256(b)\n')
    expect(src).not.toContain('sha256(b).slice(0, 16)')
    expect(src).toContain('sizes[p] = b.length')
    expect(src).toContain('path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)')
  })
})

describe('a page font is used only when its bytes match (font-verify.ts)', () => {
  const real = path.join(ROOT, 'web/public/qcf/v4/p50.woff2')
  // A stand-in when the fonts are not here: the check is the same for any bytes and any manifest.
  const font = fs.existsSync(real) ? fs.readFileSync(real) : Buffer.from('wOF2 stand-in')
  const fetchOf = (b: Buffer | null, status = 200) => vi.fn(async () => (b ? new Response(new Uint8Array(b), { status }) : new Response('', { status: 404 }))) as unknown as typeof fetch
  beforeEach(() => resetFontManifests())

  it('the digest is SHA-256, as Node computes it', async () => {
    expect(Buffer.from((await sha256(buf(font)))!).equals(digest(font))).toBe(true)
  })
  it.skipIf(!fs.existsSync(real))('match: page 50 of 1439, fetched, hashed, the same bytes back', async () => {
    const got = await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(font))
    expect(got).not.toBeNull()
    expect(Buffer.from(got!).equals(font)).toBe(true)
  })
  it('mismatch: one byte changed, another page\'s font, or another print\'s: null (the Complex\'s text)', async () => {
    const one = Buffer.from(font)
    one[one.length - 1] ^= 1
    expect(await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(one))).toBeNull()
    expect(await checkFontBytes('v4', 51, buf(font))).toBeNull()
    expect(await checkFontBytes('v2', 50, buf(font))).toBeNull()
    expect(await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(null))).toBeNull()
  })
  it('a missing manifest entry: nothing is fetched, null', async () => {
    const f = fetchOf(font)
    expect(await verifiedFontBytes('v4', 605, '/qcf/v4/p605.woff2', f)).toBeNull()
    expect(await verifiedFontBytes('v4', 0, '/qcf/v4/p0.woff2', f)).toBeNull()
    expect(f).not.toHaveBeenCalled()
    expect(await checkFontBytes('v4', 50, null)).toBeNull()
  })
  it('a kept copy that fails is taken out of «qcf-fonts»; one that matches stays', async () => {
    const deleted: string[] = []
    vi.stubGlobal('caches', { open: async () => ({ delete: async (u: string) => (deleted.push(u), true) }) })
    try {
      const bad = Buffer.from(font)
      bad[0] ^= 1
      await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(bad))
      expect(deleted).toEqual(['/qcf/v4/p50.woff2'])
      if (fs.existsSync(real)) {
        await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(font))
        expect(deleted).toHaveLength(1)
      }
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('without crypto.subtle (an insecure context, an old WebView): fails closed, null', async () => {
    vi.stubGlobal('crypto', {})
    try {
      expect(await sha256(buf(font))).toBeNull()
      expect(await verifiedFontBytes('v4', 50, '/qcf/v4/p50.woff2', fetchOf(font))).toBeNull()
    } finally {
      vi.unstubAllGlobals()
    }
  })
  it('the manifest loads as part of the app\'s code (a chunk of the bundle), not from the server', async () => {
    expect((await fontManifest('v4'))?.length).toBe(604 * 32)
    const src = read('web/src/quran/mushaf/font-verify.ts')
    expect(src).toContain("import('./font-sha256/v4.json')")
    expect(src).not.toMatch(/fetch\([^)]*font-sha256/)
  })
  it('the reader, the text view\'s 1422 glyphs and the packages all go through the check; no page font by URL', () => {
    const pages = read('web/src/quran/mushaf/pages.ts')
    // A package's copy is checked again when read (packages.ts fontBytes), the CDN's when fetched.
    expect(pages).toContain('verifiedFontBytes(font, page, cdnFontUrl(font, page))')
    expect(pages).toContain('p.fontBytes(font as PrintKey, page)')
    expect(pages).not.toMatch(/url\(\$\{|format\('woff2'\)|format\('truetype'\)/)
    const qcf = read('web/src/quran/qcf.ts')
    expect(qcf).toContain("loadPageFont('v2', page)")
    expect(qcf).not.toContain('url(/qcf/v2/p')
    const pkg = read('web/src/quran/mushaf/packages.ts')
    expect(pkg).toContain('checkFontBytes(key, it.page, b)')
    expect(pkg).toContain('const ok = await checkFontBytes(key, page, b)')
    expect(fs.existsSync(path.join(ROOT, 'web/src/quran/mushaf/offline.ts'))).toBe(false)
  })
})

describe('the ayah-end number (qcf-match.ts)', () => {
  // Rows in the shape /api/qf/page/:n gives (page 50, read from next on 4 Nov: the end row's `u` and `q` are the ayah
  // number in Arabic-Indic digits, e.g. { s: 3, a: 2, p: 8, t: 'end', u: '٢', q: '٢' }); the words are stand-ins.
  const W = (a: number, p: number, q: string, t = 'word'): QcfWord => ({ s: 3, a, p, t, c: String.fromCodePoint(0xfc00 + a * 20 + p), l: 3, u: t === 'end' ? q : null, q })
  const complex = (s: number, a: number) => (s === 3 ? ({ 1: ['الٓمٓ'], 2: ['ٱللَّهُ', 'لَآ'], 12: ['قُل', 'لِّلَّذِينَ'] } as Record<number, string[]>)[a] ?? null : null)
  const page = [W(1, 1, 'الٓمٓ'), W(1, 2, '١', 'end'), W(2, 1, 'ٱللَّهُ'), W(2, 2, 'لَآ'), W(2, 3, '٢', 'end'), W(12, 1, 'قُل'), W(12, 2, 'لِّلَّذِينَ'), W(12, 3, '١٢', 'end')]
  it('Arabic-Indic digits, as QF writes them', () => {
    expect([1, 2, 12, 286].map(arabicIndic)).toEqual(['١', '٢', '١٢', '٢٨٦'])
  })
  it('a correct page: drawn', () => {
    expect(matchPage(page, complex)).toMatchObject({ ok: true, mismatches: [] })
  })
  it('a tampered end number (another ayah\'s, Western digits, none): the page falls back', () => {
    for (const bad of ['٣', '2', '', '٢ ']) {
      const m = matchPage(page.map((w) => (w.t === 'end' && w.a === 2 ? { ...w, q: bad, u: bad } : w)), complex)
      expect(m.ok, bad).toBe(false)
      expect(m.mismatches).toEqual([{ key: '3:2', p: 3, qf: bad, complex: 'end ٢' }])
    }
    // One of the two texts off is off; both missing is off.
    expect(matchPage(page.map((w) => (w.t === 'end' && w.a === 12 ? { ...w, u: '١٣' } : w)), complex).ok).toBe(false)
    expect(endNumberOk({ ...page[1], u: null, q: null })).toBe(false)
    expect(endNumberOk({ ...page[1], u: null })).toBe(true)
  })
  it('the reader\'s own check (pages.ts) is checkPrintPage: the quarter mark, the tanween, then the words and ends', () => {
    const hizb = (s: number, a: number) => s === 3 && a === 2
    const marked = page.map((w) => (w.a === 2 && w.p === 1 ? { ...w, q: `۞ ${w.q}` } : w))
    expect(checkPrintPage(marked, complex, hizb).ok).toBe(true)
    expect(checkPrintPage(marked, complex, () => false).ok).toBe(false)
    expect(checkPrintPage(marked.map((w) => (w.t === 'end' && w.a === 1 ? { ...w, q: '٢', u: '٢' } : w)), complex, hizb).ok).toBe(false)
    expect(read('web/src/quran/mushaf/pages.ts')).toContain('checkPrintPage(words,')
    expect(read('scripts/qf/qcf-match-report.mjs')).toContain('checkPrintPage(')
  })
  it('the old comment is gone: the end mark is QF\'s glyph, checked', () => {
    const src = read('web/src/quran/qcf-match.ts')
    expect(src).not.toContain("the ayah-end marker is the app's own")
    expect(read('web/src/quran/mushaf/MushafPage.tsx')).toMatch(/mw-end[\s\S]{0,600}\{w\.c\}/)
  })
})

describe('al-Husary\'s Muallim (QF 12) for «المعلّم»', () => {
  const KEYS = { QF_CLIENT_ID: 'id-test', QF_CLIENT_SECRET: 'secret-test', QF_EXTRAS: 'on' } as Env
  const LIST = [
    { id: 6, name: 'Mahmoud Khalil Al-Husary', style: { name: 'Murattal' }, qirat: { name: 'Hafs' } },
    { id: 12, name: 'Mahmoud Khalil Al-Husary', style: { name: 'Muallim' }, qirat: { name: 'Hafs' } },
  ]
  const fatiha = Array.from({ length: 7 }, (_, i) => ({ verse_key: `1:${i + 1}`, timestamp_from: i * 9000, timestamp_to: i * 9000 + 8000 }))
  const fake = (list = LIST) =>
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/oauth2/token')) return new Response(JSON.stringify({ access_token: 'tok', expires_in: 3600 }))
      if (url.includes('/resources/chapter_reciters')) return new Response(JSON.stringify({ reciters: list }))
      if (/\/chapter_recitations\/12\/1\?segments=true$/.test(url)) return new Response(JSON.stringify({ audio_file: { audio_url: 'https://download.quranicaudio.com/qdc/khalil_al_husary/muallim/1.mp3', file_size: 1, timestamps: fatiha } }))
      return new Response('{}', { status: 404 })
    }) as unknown as typeof fetch
  const CFG = config as ExtrasConfig
  const get = (p: string, cfg: ExtrasConfig, f = fake()) => handleQfExtras(new Request(`https://x${p}`), KEYS, new URL(`https://x${p}`), f, cfg)

  it('the entry: QF 12, style Muallim, on since the timing check passed on next (114/114, add143): `passed` is [12] alone', () => {
    expect(CFG.muallim).toMatchObject({ qf: 12, style: 'Muallim' })
    expect(CFG.passed).toEqual([12])
    // No other reciter or source: still the ten, and the same audio host.
    expect(CFG.reciters).toHaveLength(10)
    expect(CFG.audioOrigins).toEqual(['https://download.quranicaudio.com'])
  })
  it('found by id only while QF\'s list still calls it Muallim; never by name among the ten', () => {
    expect(resolveMuallim(LIST, CFG)).toMatchObject({ qf: 12, qfName: 'Mahmoud Khalil Al-Husary' })
    expect(resolveMuallim([{ ...LIST[1], style: { name: 'Murattal' } }], CFG)).toBeNull()
    expect(resolveMuallim([LIST[0]], CFG)).toBeNull()
    expect(resolveTen(LIST, CFG).map((r) => r.qf)).toEqual([6])
  })
  it('not passed: /api/qf/reciters gives muallim null (the ayah repetition stays), his candidate for the check', async () => {
    const j = (await (await get('/api/qf/reciters', { ...CFG, passed: [] } as ExtrasConfig))!.json()) as { reciters: unknown[]; muallim: unknown; muallimCandidate: { qf: number } | null }
    expect(j.muallim).toBeNull()
    expect(j.muallimCandidate).toEqual({ qf: 12, name: 'Mahmoud Khalil Al-Husary' })
    expect(j.reciters.map((x) => (x as { qf: number }).qf)).not.toContain(12)
  })
  it('passed: listed as «المعلّم»\'s reciter, and his suras answer with the same timing checks', async () => {
    const cfg = { ...CFG, passed: [12] } as ExtrasConfig
    const j = (await (await get('/api/qf/reciters', cfg))!.json()) as { muallim: { read: number; qf: number; name: { ar: string }; suras: number[] } }
    expect(j.muallim).toMatchObject({ read: QF_READ_BASE + 12, qf: 12, name: { ar: CFG.muallim!.ar } })
    expect(j.muallim.suras).toHaveLength(114)
    expect((await get('/api/qf/recitation/12/1', cfg))!.status).toBe(200)
    // An id that is neither one of the ten nor «المعلّم»: not found.
    expect((await get('/api/qf/recitation/13/1', cfg))!.status).toBe(404)
  })
  it('the app: «المعلّم» plays him only when the server lists him, else the ayah repetition', () => {
    const reader = read('web/src/quran/mushaf/MushafReader.tsx')
    // a press before the list arrived waits for it (add150's device check), then the same rule
    expect(reader).toContain('const m = muallim ?? (await loadQfReciters().then(muallimReciter))')
    expect(reader).toContain("if (!m) return setSheet('repeat')")
    expect(reader).toContain('<Tool label={s.teaching} icon={<IcRepeat size={22} />} onClick={teach} />')
    expect(read('web/src/quran/recitation.ts')).toContain('muallim = good(j?.muallim) ? toReciter(j.muallim) : null')
  })
  it('the timing check covers him, and QF_IDS=12 keeps the others\' results', () => {
    const src = read('scripts/qf/qf-timing-check.mjs')
    expect(src).toContain('list.body?.muallimCandidate')
    expect(src).toContain('cfg.passed.filter((x) => !ids.includes(x))')
  })
})
