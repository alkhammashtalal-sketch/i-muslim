import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { Env } from '../src/index'
import { handleReader } from '../src/reader'
import { buildDb, hasFullData } from './d1-sqlite'

// Add-on 0072-add76 §4 (Talal, 1 November 18:07): «الآيات القرآنية اللي تُقرأ… يقدر يضغط على الآية يسمعها ويعرف
// تفسيرها». Every ayah in the adhkar (the two lists, data/adhkar-split.json, and «أذكار المواقف», data/mawaqif.json)
// works as in the reader, with 0072-add66's two levels, from the reader's own components; and its text is the source's
// (أ) letter for letter (data/processed/quran.jsonl), in the box (GET /api/sura), in the ayah sheet (GET /api/passage)
// and in the copy the app carries offline (web/dist/offline/sura, when built).
const ROOT = path.resolve(import.meta.dirname, '../..')
const OFFLINE = path.join(ROOT, 'web/dist/offline/sura')
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8')

type Range = { s: number; from?: number; to?: number }
type Box = { where: string; quran: Range[]; links: boolean }
/** Every Quran box of the adhkar: the two lists' and «أذكار المواقف»'s. */
function boxes(): Box[] {
  const out: Box[] = []
  const split = JSON.parse(read('data/adhkar-split.json')) as { items: { id: string; quran?: Range[]; quranLinks?: boolean }[] }
  for (const x of split.items) if (x.quran) out.push({ where: `adhkar-split ${x.id}`, quran: x.quran, links: !!x.quranLinks })
  const walk = (v: unknown, at: string) => {
    if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`))
    else if (v && typeof v === 'object') {
      const o = v as { quran?: Range[]; quranLinks?: boolean; hadith?: string }
      if (Array.isArray(o.quran)) out.push({ where: `mawaqif ${o.hadith ?? at}`, quran: o.quran, links: !!o.quranLinks })
      for (const [k, x] of Object.entries(o)) if (k !== 'quran') walk(x, `${at}.${k}`)
    }
  }
  walk(JSON.parse(read('data/mawaqif.json')), 'mawaqif')
  return out
}

const AYAT_PER_SURA: Record<number, number> = { 2: 286, 32: 30, 67: 30, 112: 4, 113: 5, 114: 6 }

describe('the adhkar\'s ayat: which they are', () => {
  it('the boxes are the mu\'awwidhat with al-Ikhlas and the end of al-Baqara, and the two suras before sleep as links', () => {
    const all = boxes()
    expect(all.length).toBeGreaterThanOrEqual(4)
    const shown = all.filter((b) => !b.links).flatMap((b) => b.quran)
    expect(shown).toContainEqual({ s: 2, from: 285, to: 286 })
    for (const s of [112, 113, 114]) expect(shown).toContainEqual({ s })
    // al-Sajda and al-Mulk are long: buttons to the reader, no ayah text in the box (0049-add1 ب).
    for (const b of all.filter((x) => x.links)) expect(b.quran.map((r) => r.s).sort()).toEqual([32, 67])
    for (const r of shown) {
      expect(AYAT_PER_SURA[r.s], `sura ${r.s} known here`).toBeTruthy()
      if (r.to) expect(r.to).toBeLessThanOrEqual(AYAT_PER_SURA[r.s])
    }
  })
})

describe('the adhkar\'s ayat open the reader\'s own sheets (add76 §4, add66\'s two levels)', () => {
  const box = read('web/src/v2/daily/adhkar/QuranBox.tsx')
  it('the box uses the reader\'s AyahSheet, AyahNumber and long press, not a copy', () => {
    // the sheet's file is read at the first touch, and the marker is a file of its own that the reader draws too: the adhkar
    // open without the Mushaf's reader (8-solid.md)
    expect(box).toMatch(/import\('\.\.\/\.\.\/\.\.\/quran\/AyahSheet'\)/)
    expect(box).toMatch(/import \{ AyahNumber \} from '\.\.\/\.\.\/\.\.\/quran\/AyahNumber'/)
    expect(read('web/src/quran/SuraView.tsx')).toMatch(/import \{ AyahNumber \} from '\.\/AyahNumber'/)
    expect(box).toMatch(/import \{ useLongPress, wordAtPoint \} from '\.\.\/\.\.\/\.\.\/quran\/longpress'/)
    expect(box).toMatch(/<AyahSheet\b/)
    // the ayah's tap opens its sheet; a long press its word (the reading's kind of index, as SuraView's text view)
    expect(box).toMatch(/setSheet\(\{ s: r\.s, aya: a\.aya, word: null \}\)/)
    expect(box).toMatch(/word: \{ kind: 'reading', i: w \}/)
    expect(box).toMatch(/wordStart=\{sheet\.word\}/)
    // the words not read by VoiceOver: the marker is the ayah, as in the reading
    expect(box).toMatch(/<AyahEnd text=\{a\.text\} hidden>/)
    // no ayah sheet or word sheet of the adhkar's own
    const dir = path.join(ROOT, 'web/src/v2/daily')
    const files = fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f))
    for (const f of files) {
      const s = fs.readFileSync(path.join(dir, f), 'utf8')
      expect(s, f).not.toMatch(/function (AyahSheet|WordSheet|AyahWords)\b/)
    }
  })
  it('«أذكار المواقف» shows its ayat through the same box', () => {
    expect(read('web/src/v2/daily/mawaqif/Words.tsx')).toMatch(/<QuranBox h=/)
    expect(read('web/src/v2/daily/adhkar/Adhkar.tsx')).toMatch(/<QuranBox h=\{h\} \/>/)
  })
  it('the sheet\'s «اسأل» and «أبلغ» reach the app\'s question box and report sheet', () => {
    const app = read('web/src/App.tsx')
    expect(app).toMatch(/addEventListener\('muslim:ask-draft'/)
    expect(app).toMatch(/addEventListener\('muslim:report'/)
    expect(box).toMatch(/'muslim:ask-draft'/)
    expect(box).toMatch(/'muslim:report'/)
  })
})

describe.skipIf(!hasFullData)('the adhkar\'s ayat, letter for letter as the source (أ)', () => {
  let src: Map<string, string>
  let env: Env
  const want: { s: number; a: number; where: string }[] = []
  beforeAll(() => {
    src = new Map()
    for (const line of read('data/processed/quran.jsonl').split('\n')) {
      if (!line.trim()) continue
      const r = JSON.parse(line) as { sura: number; aya: number; text: string; source: string }
      expect(r.source).toBe('ksu')
      src.set(`${r.sura}:${r.aya}`, r.text)
    }
    env = { DB: buildDb() } as unknown as Env
    for (const b of boxes()) {
      if (b.links) continue
      for (const r of b.quran) for (let a = r.from ?? 1; a <= (r.to ?? AYAT_PER_SURA[r.s]); a++) want.push({ s: r.s, a, where: b.where })
    }
  })

  it('every ayah in the adhkar is in the source', () => {
    expect(want.length).toBeGreaterThanOrEqual(17) // 112 (4) + 113 (5) + 114 (6) + 2:285–286
    for (const w of want) expect(src.has(`${w.s}:${w.a}`), `${w.s}:${w.a} (${w.where})`).toBe(true)
  })

  it('the box (GET /api/sura) has each exactly as the source', async () => {
    const differ: string[] = []
    for (const s of new Set(want.map((w) => w.s))) {
      const url = new URL(`https://i-muslim.test/api/sura/${s}`)
      const body = (await (await handleReader(new Request(url), env, url))!.json()) as { ayat: { aya: number; text: string }[] }
      for (const w of want.filter((x) => x.s === s)) {
        const a = body.ayat.find((x) => x.aya === w.a)
        if (!a || a.text !== src.get(`${s}:${w.a}`)) differ.push(`${s}:${w.a}`)
      }
    }
    expect(differ).toEqual([])
  })

  it('the ayah sheet (GET /api/passage) has each exactly as the source', async () => {
    const differ: string[] = []
    for (const w of want) {
      const url = new URL(`https://i-muslim.test/api/passage/quran:${w.s}:${w.a}`)
      const body = (await (await handleReader(new Request(url), env, url))!.json()) as { text: string }
      if (body.text !== src.get(`${w.s}:${w.a}`)) differ.push(`${w.s}:${w.a}`)
    }
    expect(differ).toEqual([])
  })

  it.skipIf(!fs.existsSync(OFFLINE))('the copy the app carries offline has each exactly as the source', () => {
    const differ: string[] = []
    for (const w of want) {
      const body = JSON.parse(fs.readFileSync(path.join(OFFLINE, `${w.s}.json`), 'utf8')) as { ayat: { aya: number; text: string }[] }
      if (body.ayat.find((x) => x.aya === w.a)?.text !== src.get(`${w.s}:${w.a}`)) differ.push(`${w.s}:${w.a}`)
    }
    expect(differ).toEqual([])
  })
})
