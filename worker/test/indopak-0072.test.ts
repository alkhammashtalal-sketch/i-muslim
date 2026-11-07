// The Indo-Pak mushaf (add-on 0072-add147 §4; Talal's add122 §1 as add123 §3 corrected it, and add127 §7): the King
// Fahd Complex's «رواية حفص نستعليق» 0.10 (text and font, source أ٢) on QUL's «KFGQPC Nastaleeq 15 lines layout»,
// an optional package in «المصاحف» with the line «الرسم الهندي/الباكستاني — رواية حفص عن عاصم».
// 1. the fingerprints of the 6,236 ayat, committed (data/indopak-fingerprints.json), and the 42 accepted rasm
//    differences (relay/w1/0072-review-queue/reader-qf/indopak-42.md);
// 2. where data/sources is here (outside git): the Complex's zip read again, every ayah's fingerprint matched, 6,236 of
//    6,236, and its words matched to the Complex's Hafs words in the tiers of docs/sources-quran-reader.md;
// 3. where the package's files are built here (web/public/mushaf/indopak, outside git): they are the manifest's, and
//    the laid pages hold each of the 6,236 ayat exactly as its fingerprint;
// 4. the package manager (indopak.ts): download, the integrity failure, a stop, the delete, a damaged kept file;
// 5. the card's strings, the page's fit (two lines never touch), and the page index.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { memoryStore } from '../../web/src/quran/mushaf/blob-store'
import { createIndopak, deleteIndopak, indexOf, IP_PAGES, ipNumbersDrawn, parseIpData, SPLIT_AYAT, type IpData } from '../../web/src/quran/mushaf/indopak'
import { IP_STRINGS } from '../../web/src/quran/mushaf/indopak-strings'
import { fitIpPage } from '../../web/src/quran/mushaf/IndopakPage'
import { getMushafPrefs, savedEdition, setEdition } from '../../web/src/quran/mushaf/editions'
import { INDOPAK_ON, indopakOn } from '../../web/src/quran/mushaf/indopak-flag'
import manifest from '../../web/src/quran/mushaf/indopak-manifest.json'
// @ts-expect-error a build script, plain JavaScript
import * as lib from '../../scripts/ingest/indopak-lib.mjs'
// @ts-expect-error a build script, plain JavaScript
import { readComplex, layAll, applyLinePatches, applyTextPatches, LINE_PATCHES, PRINT, TEXT_PATCHES, DOC_SHA, FONT_SHA, ZIP_SHA } from '../../scripts/ingest/indopak-build.mjs'

const ROOT = path.resolve(import.meta.dirname, '../..')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const sha = (b: Buffer | string) => crypto.createHash('sha256').update(b).digest('hex')
/** data/sources here, or in the main checkout (a git worktree). */
function sources(): string | null {
  for (const d of [path.join(ROOT, 'data/sources'), path.resolve(ROOT, '../../../data/sources')]) if (fs.existsSync(path.join(d, 'qurancomplex-nastaleeq/HafsNastaleeq-Ver10.zip'))) return d
  return null
}
const SRC = sources()
const HAVE_QUL = !!SRC && fs.existsSync(path.join(SRC, 'qul-layouts/nastaleeq15-pages/p610.html'))
const HAFS = path.join(ROOT, 'web/public/uthmani/hafs.json')
const BUILT = path.join(ROOT, 'web/public', manifest.data.path)
const FONT = path.join(ROOT, 'web/public', manifest.font.path)

type Patch = { ayah: string; print: number; why: string; file: string; corrected: string }
const FP = JSON.parse(read('data/indopak-fingerprints.json')) as { zip: string; doc: string; tiers: Record<string, number>; differ: string[]; ayat: string[]; patches: Patch[]; print: { sha256: string } }
const SURA_AYAT = JSON.parse(read('web/src/v2/reading/quran-meta.json')).suraAyat as Record<string, number>

// The 42 ayat of relay/w1/0072-review-queue/reader-qf/indopak-42.md (add127 §7: known Indo-Pak rasm, the same words,
// accepted), by sura:ayah, as that table lists them; each matched to the Complex's print (add149 §1,
// relay/w1/0072-review-queue/indopak-147/indopak-42-verified-ar.md): 39 as the print, and three whose split the print
// does not have, corrected (TEXT_PATCHES), now the same words as Hafs.
const CORRECTED_FROM_42 = ['6:111', '10:32', '11:6']
const ACCEPTED_42 = {
  split: ['4:78', '23:44', '26:92'],
  seat: ['7:103', '10:75', '10:83', '11:97', '23:46', '28:32', '43:46', '3:144', '21:34', '6:34', '2:257', '6:128', '41:31', '10:15', '16:90', '20:130', '30:8', '30:16', '42:51', '24:11', '70:38', '74:52', '80:37', '28:30', '35:43', '20:76', '39:34', '46:4'],
  other: ['6:121', '33:6', '19:74', '20:71', '26:49', '55:54', '68:50', '72:16'],
}
const sorted = (xs: string[]) => [...xs].sort()

describe('the fingerprints of the 6,236 ayat (data/indopak-fingerprints.json)', () => {
  it('one per ayah, in order, sura by sura as the Quran\'s count, each a full SHA-256, none repeated', () => {
    expect(FP.ayat.length).toBe(6236)
    const want: string[] = []
    for (let s = 1; s <= 114; s++) for (let a = 1; a <= SURA_AYAT[s]; a++) want.push(`${s}:${a}`)
    expect(FP.ayat.map((x) => x.split(' ')[0])).toEqual(want)
    const hex = FP.ayat.map((x) => x.split(' ')[2])
    expect(hex.every((h) => /^[0-9a-f]{64}$/.test(h))).toBe(true)
    // Two ayat of the same words would share a fingerprint (al-Rahman's refrain): the key keeps each one apart.
    expect(new Set(FP.ayat).size).toBe(6236)
    // Each one's page in the Complex's file, 1 to 610, never going back.
    const pages = FP.ayat.map((x) => Number(x.split(' ')[1]))
    expect(pages[0]).toBe(1)
    expect(pages.at(-1)).toBe(610)
    expect(pages.every((p, i) => i === 0 || p >= pages[i - 1])).toBe(true)
  })
  it('the zip and the Word file are the ones fetched from the Complex on 3 November', () => {
    expect(FP.zip).toBe(ZIP_SHA)
    expect(FP.doc).toBe(DOC_SHA)
    expect(ZIP_SHA).toBe('56543ae78f1792b6b8911ba57dd70fb542a311ac0339b1f85563ff446d021442')
  })
  it('the words against the Complex\'s Hafs: 4,195 the same, 2,002 alif and hamza spelling, and 39 of the 42 of add127 §7 (three corrected)', () => {
    expect(FP.tiers).toEqual({ same: 4195, alif: 2002, seat: 28, split: 3, other: 8 })
    const by = (t: string) => FP.differ.filter((x) => x.endsWith(` ${t}`)).map((x) => x.split(' ')[0])
    expect(FP.differ.length).toBe(39)
    for (const k of CORRECTED_FROM_42) expect(FP.differ.some((x) => x.startsWith(`${k} `))).toBe(false)
    expect(sorted(by('split'))).toEqual(sorted(ACCEPTED_42.split))
    expect(sorted(by('seat'))).toEqual(sorted(ACCEPTED_42.seat))
    expect(sorted(by('other'))).toEqual(sorted(ACCEPTED_42.other))
  })
})

describe('the lines where QUL\'s data is not the file\'s text (data/indopak-layout-notes.json)', () => {
  it('are listed with what was done; on every line placed by count, the words are QUL\'s, place for place', () => {
    const { notes } = JSON.parse(read('data/indopak-layout-notes.json')) as { notes: { page: number; line: number; kind: string; samePlaces?: boolean }[] }
    expect(notes.length).toBeGreaterThan(0)
    expect(notes.every((n) => ['split-word', 'qul-script', 'mark-order', 'crossed', 'qul-text', 'print-line'].includes(n.kind))).toBe(true)
    // The one line break taken from the Complex's print (add149 §1): al-Nisa 85, page 91, line 10.
    expect(notes.filter((n) => n.kind === 'print-line')).toEqual([{ page: 91, line: 10, kind: 'print-line' }])
    expect(notes.filter((n) => n.kind === 'qul-script').every((n) => n.samePlaces === true)).toBe(true)
    // «لَوْمَا» (al-Hijr 7) is one word in the Complex's file, two in QUL's: it stays whole.
    expect(notes).toContainEqual(expect.objectContaining({ page: 262, line: 5, kind: 'split-word' }))
  })
})

describe('the package\'s manifest, inside the app (indopak-manifest.json)', () => {
  it('610 pages, 6,236 ayat, the Complex\'s font and the pages, each with its size and full SHA-256', () => {
    expect(manifest.pages).toBe(610)
    expect(IP_PAGES).toBe(610)
    expect(manifest.ayat).toBe(6236)
    expect(manifest.font).toMatchObject({ path: 'mushaf/indopak/HafsNastaleeq-Ver10.otf', sha256: FONT_SHA })
    expect(manifest.font.bytes).toBe(254020)
    expect(manifest.data.path).toBe('mushaf/indopak/pages.json')
    expect(manifest.data.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(manifest.data.bytes).toBeGreaterThan(500_000)
  })
  it('the full texts stay out of git (web/.gitignore: public/mushaf/), the script that builds them is in it', () => {
    expect(read('web/.gitignore')).toMatch(/^public\/mushaf\/$/m)
    expect(read('scripts/ingest/indopak-build.mjs')).toContain("const MANIFEST = path.join(ROOT, 'web/src/quran/mushaf/indopak-manifest.json')")
  })
})

describe.skipIf(!SRC)('the Complex\'s file read again (data/sources, outside git)', () => {
  it('its zip, font and Word file are the pinned ones; 610 pages, 114 suras, 6,236 ayat; every ayah its fingerprint', () => {
    const c = readComplex(SRC!)
    expect(sha(c.font)).toBe(FONT_SHA)
    expect(c.pages.length).toBe(610)
    expect(c.ayat.length).toBe(6236)
    // The text read through the piece table is the one extracted on 3 November (check/HafsNastaleeq-Ver10.main-text.txt).
    expect(sha(Buffer.from(c.text, 'utf8'))).toBe('658bb7d66637222d4f82177669121463ff409cbd6fb622cdf95ee3831523cf15')
    let matched = 0
    c.ayat.forEach((a: { s: number; a: number; words: string[]; page: number }, i: number) => {
      expect(FP.ayat[i]).toBe(`${a.s}:${a.a} ${a.page} ${lib.ayahSha(a.words)}`)
      matched++
    })
    expect(matched).toBe(6236)
    // The file as it is: every ayah its fingerprint but the six corrected, which are their `file` fingerprints.
    const fixed = new Map(FP.patches.map((p) => [p.ayah, p]))
    let same = 0
    c.fileAyat.forEach((a: { s: number; a: number; words: string[] }, i: number) => {
      const k = `${a.s}:${a.a}`
      const h = lib.ayahSha(a.words)
      if (fixed.has(k)) expect(h).toBe(fixed.get(k)!.file)
      else if (h === FP.ayat[i].split(' ')[2]) same++
    })
    expect(same).toBe(6236 - 6)
  })
  it('each correction from the print joins one word the file splits, its letters unchanged (add149 §1)', () => {
    const c = readComplex(SRC!)
    const at = (ayat: { s: number; a: number; words: string[] }[], k: string) => ayat.find((a) => `${a.s}:${a.a}` === k)!.words
    for (const p of TEXT_PATCHES as { ayah: string; before: string; after: string }[]) {
      const file = at(c.fileAyat, p.ayah)
      const fixed = at(c.ayat, p.ayah)
      // One word fewer; the letters and marks of the ayah the same, in the same order.
      expect(fixed.length, p.ayah).toBe(file.length - 1)
      expect(fixed.join(''), p.ayah).toBe(file.join(''))
      expect(fixed, p.ayah).toContain(p.after)
      const i = file.findIndex((w, j) => `${w}${file[j + 1]}` === p.after)
      expect(i, p.ayah).toBeGreaterThanOrEqual(0)
      expect(lib.ayahSha(file), p.ayah).toBe(FP.patches.find((x) => x.ayah === p.ayah)!.file)
      expect(lib.ayahSha(fixed), p.ayah).toBe(FP.patches.find((x) => x.ayah === p.ayah)!.corrected)
    }
  })
  it.skipIf(!fs.existsSync(HAFS))('the words against web/public/uthmani/hafs.json: the same tiers, the same 42', () => {
    const c = readComplex(SRC!)
    const hafs = JSON.parse(fs.readFileSync(HAFS, 'utf8')) as { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
    const tiers: Record<string, number> = {}
    const differ: string[] = []
    let i = 0
    for (const s of hafs.suras)
      for (const a of s.ayat) {
        const t = lib.matchTier(a.words, c.ayat[i++].words)
        tiers[t] = (tiers[t] ?? 0) + 1
        if (t === 'split' || t === 'seat' || t === 'other') differ.push(`${s.sura}:${a.aya} ${t}`)
      }
    expect(tiers).toEqual(FP.tiers)
    expect(differ).toEqual(FP.differ)
  })
  it('every character of the pages is in the Complex\'s font (cmap)', () => {
    const c = readComplex(SRC!)
    const chars = lib.cmapChars(c.font)
    const body = c.text.split('\x0c').slice(1).join('')
    expect([...new Set([...body].filter((ch) => ch.codePointAt(0)! > 32 && !chars.has(ch.codePointAt(0)!)))]).toEqual([])
  })
  it.skipIf(!HAVE_QUL)('QUL\'s 610 pages laid with the file\'s words: 15 lines each, every ayah on them as its fingerprint', () => {
    const c = readComplex(SRC!)
    const { laid, notes } = layAll(SRC!, c.pages)
    expect(notes.map(({ file: _f, qul: _q, ...n }: Record<string, unknown>) => n)).toEqual(JSON.parse(read('data/indopak-layout-notes.json')).notes)
    expect(laid.length).toBe(610)
    expect(laid.every((pg: unknown[]) => pg.length === 15)).toBe(true)
    const held = lib.ayatOfPages(laid) as Map<string, string[]>
    expect(held.size).toBe(6236)
    c.ayat.forEach((a: { s: number; a: number }, i: number) => expect(lib.ayahSha(held.get(`${a.s}:${a.a}`))).toBe(FP.ayat[i].split(' ')[2]))
  }, 60_000)
})

describe.skipIf(!fs.existsSync(BUILT) || !fs.existsSync(FONT))('the package\'s files as built (web/public/mushaf/indopak, outside git)', () => {
  it('are the manifest\'s, byte for byte; the font is the Complex\'s unchanged', () => {
    const d = fs.readFileSync(BUILT)
    expect(d.length).toBe(manifest.data.bytes)
    expect(sha(d)).toBe(manifest.data.sha256)
    const f = fs.readFileSync(FONT)
    expect(f.length).toBe(manifest.font.bytes)
    expect(sha(f)).toBe(FONT_SHA)
  })
  it('the 610 pages hold each of the 6,236 ayat exactly as its fingerprint, in order', () => {
    const data = parseIpData(JSON.parse(fs.readFileSync(BUILT, 'utf8')))!
    expect(data).not.toBeNull()
    const held = lib.ayatOfPages(data.pages) as Map<string, string[]>
    expect([...held.keys()]).toEqual(FP.ayat.map((x) => x.split(' ')[0]))
    let ok = 0
    FP.ayat.forEach((x) => {
      const [k, , h] = x.split(' ')
      if (lib.ayahSha(held.get(k)) === h) ok++
    })
    expect(ok).toBe(6236)
    // Al-Fatiha on page 1, al-Baqara from page 2, an-Nas on page 610; 114 titles and 112 basmalas (not at-Tawba,
    // and al-Fatiha's is its ayah 1).
    const idx = indexOf(data)
    expect(idx.pageOf(1, 1)).toBe(1)
    expect(idx.pageOf(2, 1)).toBe(2)
    expect(idx.pageOf(114, 6)).toBe(610)
    let titles = 0
    let basmalas = 0
    for (const pg of data.pages)
      for (const L of pg) {
        if (L.k === 'h' || L.k === 'hb') titles++
        if (L.k === 'b' || L.k === 'hb') basmalas++
      }
    expect(titles).toBe(114)
    expect(basmalas).toBe(112)
  })
})

// ---- the package manager ---------------------------------------------------------------------------------------------
const FILES = [
  { path: 'mushaf/indopak/font.otf', bytes: 0, sha256: '' },
  { path: 'mushaf/indopak/pages.json', bytes: 0, sha256: '' },
]
const BODY: Record<string, Buffer> = { 'mushaf/indopak/font.otf': Buffer.from('OTTO a font'), 'mushaf/indopak/pages.json': Buffer.from('{"v":1}') }
for (const f of FILES) {
  f.bytes = BODY[f.path].length
  f.sha256 = sha(BODY[f.path])
}
type Net = { calls: string[]; down?: boolean; wrong?: string; html?: string }
function network(n: Net): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    n.calls.push(url)
    if (init?.signal?.aborted) throw new DOMException('stopped', 'AbortError')
    if (n.down) throw new TypeError('Failed to fetch')
    const p = url.replace('https://app.test/', '')
    if (n.html === p) return new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })
    const b = BODY[p]
    if (!b) return new Response('', { status: 404 })
    return new Response(new Uint8Array(n.wrong === p ? Buffer.concat([b, Buffer.from('x')]) : b), { headers: { 'content-type': 'application/octet-stream' } })
  }) as typeof fetch
}
function manager(net: Net, store = memoryStore()) {
  const p = createIndopak({ store: () => store, fetch: network(net), online: () => !net.down, appOrigin: 'https://app.test', files: FILES })
  return { p, store }
}

describe('the Indo-Pak package manager (indopak.ts)', () => {
  it('nothing until asked; then both files from the app\'s own server, each checked, kept, ready', async () => {
    const net: Net = { calls: [] }
    const { p, store } = manager(net)
    await p.load()
    expect(p.loaded()).toBe(true)
    expect(p.view()).toMatchObject({ status: 'none', files: 0, total: 2, totalBytes: BODY['mushaf/indopak/font.otf'].length + 7 })
    expect(net.calls).toEqual([])
    await p.download()
    expect(p.view()).toMatchObject({ status: 'ready', files: 2, error: null })
    expect(net.calls).toEqual(['https://app.test/mushaf/indopak/font.otf', 'https://app.test/mushaf/indopak/pages.json'])
    expect(store.files.has('indopak/mushaf/indopak/font.otf')).toBe(true)
    expect(Buffer.from((await p.fileBytes('mushaf/indopak/font.otf'))!).equals(BODY['mushaf/indopak/font.otf'])).toBe(true)
    // A second manager on the same device finds it ready, with no request.
    const again = createIndopak({ store: () => store, fetch: network(net), online: () => true, appOrigin: 'https://app.test', files: FILES })
    await again.load()
    expect(again.view().status).toBe('ready')
  })
  it('a file that is not its fingerprint is not kept, and the download stops as failed («integrity»)', async () => {
    const net: Net = { calls: [], wrong: 'mushaf/indopak/pages.json' }
    const { p, store } = manager(net)
    await p.download()
    expect(p.view()).toMatchObject({ status: 'failed', error: 'integrity', files: 1 })
    expect(store.files.has('indopak/mushaf/indopak/pages.json')).toBe(false)
    // Resumed with the right file: only the missing one is asked for.
    net.wrong = undefined
    net.calls = []
    await p.download()
    expect(p.view().status).toBe('ready')
    expect(net.calls).toEqual(['https://app.test/mushaf/indopak/pages.json'])
  })
  it('a server answering with its page (text/html) is not the file: «unavailable», not «network»; no connection: «offline», nothing asked', async () => {
    const net: Net = { calls: [], html: 'mushaf/indopak/font.otf' }
    const { p } = manager(net)
    await p.download()
    // The file is not on the server (next before its files are deployed): not a dropped connection (morning-1.2 §6 item 2).
    expect(p.view()).toMatchObject({ status: 'failed', error: 'unavailable', files: 0 })
    const off = manager({ calls: [], down: true })
    await off.p.download()
    expect(off.p.view()).toMatchObject({ status: 'none', error: 'offline' })
  })
  it('a kept file damaged later is found when read: null, and the package is partial again', async () => {
    const { p, store } = manager({ calls: [] })
    await p.download()
    store.files.set('indopak/mushaf/indopak/pages.json', new TextEncoder().encode('{"v":2}').buffer as ArrayBuffer)
    expect(await p.fileBytes('mushaf/indopak/pages.json')).toBeNull()
    expect(p.view()).toMatchObject({ status: 'partial', files: 1 })
  })
  it('delete: its files go, and reading it the reader goes back to «نص المصحف بلا صفحات»', async () => {
    const { p, store } = manager({ calls: [] })
    await p.download()
    setEdition('indopak')
    expect(getMushafPrefs().edition).toBe('indopak')
    await deleteIndopak(p)
    expect(p.view()).toMatchObject({ status: 'none', files: 0, bytes: 0 })
    expect([...store.files.keys()].filter((k) => k.startsWith('indopak/'))).toEqual([])
    expect(getMushafPrefs().edition).toBe('text')
  })
})

describe('the card, the page and the index', () => {
  it('the line under its name is Talal\'s, letter for letter (add122 §1); ten languages; no Latin inside the Arabic', () => {
    expect(IP_STRINGS.ar.line).toBe('الرسم الهندي/الباكستاني — رواية حفص عن عاصم')
    expect(Object.keys(IP_STRINGS).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
    for (const k of ['ar', 'ur'] as const) for (const v of Object.values(IP_STRINGS[k])) expect(v).not.toMatch(/[A-Za-z]/)
  })
  it('the page\'s fit: the widest line within the measure, and two lines never touch (3 px at least)', () => {
    const ink = Array.from({ length: 15 }, (_, i) => ({ w: 900 + i * 10, a: 120, d: 80 }))
    for (const [W, H] of [[390, 700], [320, 500], [1024, 1300]]) {
      const f = fitIpPage(ink, W, H, true)
      expect((Math.max(...ink.map((x) => x.w)) * f.size) / 100).toBeLessThanOrEqual(0.97 * (W - 24) + 0.01)
      for (let i = 1; i < ink.length; i++) expect(((ink[i - 1].d + ink[i].a) * f.size) / 100).toBeLessThanOrEqual(f.pitch - 3 + 0.01)
    }
  })
  it('the index: each page\'s first ayah, and each ayah\'s page (where its first word is)', () => {
    const line = (w: [string, number, number, 1?][]) => ({ k: 'a' as const, w: w as never })
    const blank = { k: '-' as const }
    const pages = Array.from({ length: 610 }, () => Array.from({ length: 15 }, () => blank)) as IpData['pages']
    pages[0] = [{ k: 'h', s: 1, t: 'سورة' }, line([['أ', 1, 1], ['١', 1, 1, 1], ['ب', 1, 2]]), ...Array.from({ length: 13 }, () => blank)]
    pages[1] = [line([['ج', 1, 2], ['٢', 1, 2, 1]]), { k: 'hb', s: 2, t: 'سورة', b: 'بسم' }, line([['د', 2, 1]]), ...Array.from({ length: 12 }, () => blank)]
    const d = parseIpData({ v: 1, pages })!
    expect(d).not.toBeNull()
    const idx = indexOf(d)
    expect(idx.first[0]).toEqual([1, 1])
    expect(idx.first[1]).toEqual([1, 2])
    expect(idx.pageOf(1, 2)).toBe(1)
    expect(idx.pageOf(2, 1)).toBe(2)
    expect(parseIpData({ v: 1, pages: pages.slice(1) })).toBeNull()
  })
})

describe('the corrections from the Complex\'s print (add-on 0072-add149 §1)', () => {
  const T = TEXT_PATCHES as { ayah: string; before: string; after: string; print: number }[]
  it('the print is the Complex\'s «مصحف نستعليق» of 1440 AH, the copy read pinned by its SHA-256', () => {
    expect(PRINT.sha256).toBe('97587a1dc756d8390258a95ae9e5a08a22e87e761405d5af02ccc92d75410a27')
    expect(FP.print.sha256).toBe(PRINT.sha256)
  })
  it('six, each listed with its ayah and its print page; the fingerprints file lists the same six', () => {
    expect(T.map((p) => p.ayah)).toEqual(['6:111', '8:41', '10:32', '11:6', '58:1', '79:33'])
    expect(FP.patches.map((p) => p.ayah)).toEqual(T.map((p) => p.ayah))
    expect(T.map((p) => p.print)).toEqual([143, 183, 213, 223, 543, 589])
    for (const p of FP.patches) {
      expect(p.file).toMatch(/^[0-9a-f]{64}$/)
      expect(p.corrected).not.toBe(p.file)
      expect(FP.ayat.find((x) => x.startsWith(`${p.ayah} `))!.split(' ')[2]).toBe(p.corrected)
    }
  })
  it('each only removes whitespace inside one word: never a letter or a mark', () => {
    for (const p of T) {
      expect(p.before.replace(/\s/g, ''), p.ayah).toBe(p.after)
      expect(p.after, p.ayah).not.toMatch(/\s/)
      expect(p.before.match(/\s/g)?.length, p.ayah).toBe(1)
    }
  })
  it('the 6:111 patch: «وَ» then the file\'s line break then «حَشَرْنَا» becomes one word', () => {
    const p = T[0]
    expect(p.before.split('\r').length).toBe(2)
    expect(applyTextPatches(`x ${p.before} y`, [p])).toBe(`x ${p.after} y`)
  })
  it('8:41, 11:6 and 58:1: the same, the waw before the file\'s line break joined to its word', () => {
    for (const p of [T[1], T[3], T[4]]) {
      expect(p.before.startsWith('وَ\r'), p.ayah).toBe(true)
      expect(applyTextPatches(`a ${p.before} b`, [p])).toBe(`a ${p.after} b`)
    }
  })
  it('10:32 and 79:33: a space inside one word, joined', () => {
    for (const p of [T[2], T[5]]) {
      expect(p.before.split(' ').length, p.ayah).toBe(2)
      expect(applyTextPatches(`a ${p.before} b`, [p])).toBe(`a ${p.after} b`)
    }
  })
  it('a patch not found once, or one that changes a letter, stops the build', () => {
    const p = { ayah: 't', before: 'وَ\rقَالَ', after: 'وَقَالَ' }
    expect(() => applyTextPatches('none here', [p])).toThrow(/0 times/)
    expect(() => applyTextPatches(`${p.before} ${p.before}`, [p])).toThrow(/2 times/)
    expect(() => applyTextPatches(p.before, [{ ...p, after: 'وَقَالُ' }])).toThrow(/only whitespace/)
    expect(() => applyTextPatches(p.before, [{ ...p, after: 'وَ قَالَ' }])).toThrow(/only whitespace/)
  })
  it('the line patch: page 91, «حَسَنَةً» to the start of line 11, as the print; refused when it is not the line\'s last word', () => {
    expect(LINE_PATCHES).toEqual([{ page: 91, line: 10, word: 'حَسَنَةً', print: 92 }])
    const w = (t: string) => [t, 4, 85] as [string, number, number]
    const lines = [{ k: 'a', w: [w('شَفَاعَةً'), w('حَسَنَةً')] }, { k: 'a', w: [w('يَّكُنْ')] }] as { k: 'a'; w: [string, number, number][] }[]
    const pad = Array.from({ length: 9 }, () => ({ k: '-' }))
    const page = [...pad, ...lines] as never[]
    expect(applyLinePatches(91, page)).toEqual([{ page: 91, line: 10, kind: 'print-line' }])
    expect(lines[0].w.map((x) => x[0])).toEqual(['شَفَاعَةً'])
    expect(lines[1].w.map((x) => x[0])).toEqual(['حَسَنَةً', 'يَّكُنْ'])
    expect(() => applyLinePatches(91, page)).toThrow(/not the line's last word/)
  })
  it.skipIf(!fs.existsSync(BUILT))('the built pages: page 91 line 11 begins «حَسَنَةً»; each corrected word is one word on its line', () => {
    const data = parseIpData(JSON.parse(fs.readFileSync(BUILT, 'utf8')))!
    const L = data.pages[90][10] as { k: string; w: [string][] }
    expect(L.w[0][0]).toBe('حَسَنَةً')
    const words = data.pages.flat().flatMap((x) => ((x as { k: string }).k === 'a' ? (x as { w: [string, number, number][] }).w : []))
    for (const p of T) {
      const [s, a] = p.ayah.split(':').map(Number)
      expect(words.filter((x) => x[1] === s && x[2] === a).map((x) => x[0]), p.ayah).toContain(p.after)
    }
    // No word of the whole mushaf is a lone «وَ» any more.
    expect(words.filter((x) => x[0] === 'وَ').length).toBe(0)
  })
  it.skipIf(!fs.existsSync(BUILT) || !fs.existsSync(HAFS))('the word sheet: SPLIT_AYAT is every ayah whose words are not as many as the Hafs words', () => {
    const data = parseIpData(JSON.parse(fs.readFileSync(BUILT, 'utf8')))!
    const held = lib.ayatOfPages(data.pages) as Map<string, string[]>
    const hafs = JSON.parse(fs.readFileSync(HAFS, 'utf8')) as { suras: { sura: number; ayat: { aya: number; words: string[] }[] }[] }
    const differ: string[] = []
    for (const s of hafs.suras)
      for (const a of s.ayat) {
        const k = `${s.sura}:${a.aya}`
        const n = held.get(k)!.filter((t) => !lib.END.test(t) && lib.letters(t)).length
        if (n !== a.words.filter((w) => lib.letters(w)).length) differ.push(k)
      }
    expect(differ).toEqual([...SPLIT_AYAT])
  })
})

describe('where the ayah numbers are drawn reversed, the Indo-Pak mushaf is not offered (add148, decision 8)', () => {
  const g = globalThis as { CSS?: unknown }
  const keep = g.CSS
  const withCss = (v: unknown, f: () => void) => {
    g.CSS = v
    try {
      f()
    } finally {
      g.CSS = keep
    }
  }
  it('offered where the engine has font-palette (iOS 18.1 WebKit, a current Chrome)', () => {
    withCss({ supports: (p: string, v?: string) => p === 'font-palette' && v === 'dark' }, () => expect(ipNumbersDrawn()).toBe(true))
  })
  it('not offered on Android 10\'s WebView 74, which has no font-palette', () => {
    withCss({ supports: () => false }, () => expect(ipNumbersDrawn()).toBe(false))
  })
  it('not offered where CSS.supports is missing', () => {
    withCss(undefined, () => expect(ipNumbersDrawn()).toBe(false))
    withCss({}, () => expect(ipNumbersDrawn()).toBe(false))
  })
  it('the sheet mounts the card only behind the check', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/mushaf/MushafSheets.tsx'), 'utf8')
    expect(src).toMatch(/\{INDOPAK_ON && ipNumbersDrawn\(\) && \(\s*<IndopakCard /)
    expect(src.match(/<IndopakCard /g)?.length).toBe(1)
  })
})

describe('the build switch (add-on 0072-add149 §1: on once the 42 ayat are checked against the print, with a kill switch)', () => {
  it('is on by default, off with VITE_INDOPAK=0', () => {
    expect(indopakOn(undefined)).toBe(true)
    expect(indopakOn('')).toBe(true)
    expect(indopakOn('1')).toBe(true)
    expect(indopakOn('0')).toBe(false)
    expect(process.env.VITE_INDOPAK).toBeUndefined()
    expect(INDOPAK_ON).toBe(true)
  })
  it('vite.config.ts writes __INDOPAK__ by the same rule', () => {
    const cfg = read('web/vite.config.ts')
    expect(cfg).toContain("__INDOPAK__: JSON.stringify((env.VITE_INDOPAK ?? process.env.VITE_INDOPAK) !== '0'),")
  })
  it('every one of the 42 has its verdict against the print, and every correction is in the build (the switch\'s condition)', () => {
    const all = [...ACCEPTED_42.split, ...ACCEPTED_42.seat, ...ACCEPTED_42.other, ...CORRECTED_FROM_42]
    expect(new Set(all).size).toBe(42)
    for (const k of CORRECTED_FROM_42) expect((TEXT_PATCHES as { ayah: string }[]).some((p) => p.ayah === k)).toBe(true)
  })
  it('a saved choice of the Indo-Pak mushaf reads as «نص المصحف بلا صفحات» where the switch is off; the prints stay', () => {
    expect(savedEdition('indopak', false)).toBe('text')
    expect(savedEdition('indopak', true)).toBe('indopak')
    for (const k of ['v4', 'v2', 'v1', 'text'] as const) {
      expect(savedEdition(k, false)).toBe(k)
      expect(savedEdition(k, true)).toBe(k)
    }
    expect(savedEdition(undefined, true)).toBe('text')
    expect(savedEdition('v9', true)).toBe('text')
    // The store reads the saved choice through it (editions.ts clean).
    expect(read('web/src/quran/mushaf/editions.ts')).toMatch(/edition: savedEdition\(p\.edition\),/)
  })
})
