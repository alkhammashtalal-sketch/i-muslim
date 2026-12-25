import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
// @ts-expect-error: plain .mjs scripts, used here for their lists and functions
import { diffFile, MUSHAFS } from '../../scripts/ingest/qurancomplex-uthmani.mjs'
// @ts-expect-error: a plain .mjs script
import { applySpans, diffWords, lettersOf, LEVELS, suraWords } from '../../scripts/ingest/word-diff.mjs'
// @ts-expect-error: a plain .mjs script
import { build as buildRecitations, RIWAYA_IDS, SRC } from '../../scripts/ingest/qiraat-recitations.mjs'
import { QIRAAT } from '../../web/src/quran/qiraat-strings'
import { BASE_LANGS, PACK_LANGS } from '../../shared/langs'

// Add-on 0072-add160 §ب2: the qira'at in the reader, from the King Fahd Complex only. The riwayat's texts and fonts
// (web/public/uthmani, letter for letter in uthmani-layer.test.ts), al-Susi added from the Complex's 2.0 file, the
// comparison with Hafs computed from the two Complex files (never written by hand), mp3quran's recitations by riwaya,
// and Hafs unchanged byte for byte from the 1.2 build (9a44ce3f).
const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT = path.join(ROOT, 'web/public/uthmani')
type Sura = { sura: number; ayat: { aya: number; words: string[] }[] }
type File = { key: string; total: number; suras: Sura[] }
type M = { key: string; total: number }
const mushafs = MUSHAFS as M[]
const index = JSON.parse(fs.readFileSync(path.join(OUT, 'index.json'), 'utf8')) as { mushafs: { key: string; v: string; bytes: number; font: string; total: number; diff?: Record<string, { bytes: number; v: string }> }[] }
const hasFiles = mushafs.every((m) => fs.existsSync(path.join(OUT, `${m.key}.json`))) && fs.existsSync(path.join(OUT, 'diff'))
const load = (key: string) => JSON.parse(fs.readFileSync(path.join(OUT, `${key}.json`), 'utf8')) as File
const at = (level: string) => (level === 'exact' ? (w: string) => w : (lettersOf as (w: string) => string))
const sha = (b: Buffer | string) => createHash('sha256').update(b).digest('hex')

// The 1.2 build's Hafs, as committed at 9a44ce3f: its index entry (`v` is the first 12 hex digits of the SHA-256 of
// hafs.json, so the same `v` is the same text byte for byte) and its font's SHA-256.
const HAFS_12 = { key: 'hafs', riwaya: { ar: 'رواية حفص عن عاصم الكوفي', latn: 'Hafs ‘an ‘Asim' }, edition: { ar: 'الخط الحاسوبي للمجمع، الإصدار ٣٫٠', latn: "the Complex's computer font, version 3.0" }, version: '3.0', font: 'KFGQPC-Hafs-V30.ttf', total: 6236, bytes: 1947041, v: '20037458e8c5' }
const HAFS_FONT_SHA = 'c9dd7e71a454565b13d89e5e6f2663a918acb0a20a23eea31eccb32a3aeec47a'

describe('Hafs is unchanged from 1.2 (9a44ce3f)', () => {
  it('its index entry, font and (when built) text are the same bytes', () => {
    expect(index.mushafs[0]).toEqual(HAFS_12)
    expect(sha(fs.readFileSync(path.join(OUT, 'fonts', HAFS_12.font)))).toBe(HAFS_FONT_SHA)
    if (fs.existsSync(path.join(OUT, 'hafs.json'))) expect(sha(fs.readFileSync(path.join(OUT, 'hafs.json'))).slice(0, 12)).toBe(HAFS_12.v)
    // and the same as git has it at 9a44ce3f, where this checkout has that commit
    let then: string | null = null
    try {
      then = execFileSync('git', ['-C', ROOT, 'show', '9a44ce3f:web/public/uthmani/index.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
    } catch {
      then = null
    }
    if (then) expect(JSON.parse(then).mushafs[0]).toEqual(index.mushafs[0])
  })
  it('the default stays Hafs, and the reader shows only a button for the rest', () => {
    const u = fs.readFileSync(path.join(ROOT, 'web/src/quran/uthmani.ts'), 'utf8')
    expect(u).toContain("export const DEFAULT_MUSHAF: MushafKey = 'hafs'")
    expect(u).toContain("export const READER_MUSHAF: MushafKey = 'hafs'")
    const sv = fs.readFileSync(path.join(ROOT, 'web/src/quran/SuraView.tsx'), 'utf8')
    expect(sv).toContain("const QiraatSheets = lazy(() => import('./QiraatSheets'))")
    // its button is a row of the reading's «…» now (the reading screen of 24 December 2026, reader-1224): the row «القراءات»,
    // whose press opens the same sheets (`data-testid="open-qiraat"`, written from the row's id)
    expect(sv).toContain("if (id === 'qiraat') setQiraat(true)")
    expect(fs.readFileSync(path.join(ROOT, 'web/src/quran/read/model.ts'), 'utf8')).toContain("row('qiraat'),")
    expect(fs.readFileSync(path.join(ROOT, 'web/src/quran/read/ReaderParts.tsx'), 'utf8')).toContain('data-testid={`open-${x.id}`}')
    // the sheets mount only once the button was pressed
    expect(sv).toMatch(/\{qiraat !== null && \(\s*<Suspense/)
  })
})

describe('al-Susi from the Complex\'s 2.0 file', () => {
  it('is listed between al-Duri and Shu‘ba, with al-Duri\'s count; the 3.0 file stays out for its numbering', () => {
    expect(index.mushafs.map((m) => m.key)).toEqual(['hafs', 'warsh', 'qalun', 'bazzi', 'qunbul', 'douri', 'susi', 'shubah'])
    const susi = index.mushafs.find((m) => m.key === 'susi')!
    expect(susi).toMatchObject({ font: 'UthmanicSousi-V20.ttf', total: 6217 })
    expect(sha(fs.readFileSync(path.join(OUT, 'fonts', susi.font)))).toBe('48b5932d1a278481694e4b03755ca7189c60280327d0dbb87f90af4f1387e4ea')
  })
  it.skipIf(!hasFiles)('numbers al-Mulk 1…30, and each pair of one reader\'s riwayat has one count', () => {
    expect(load('susi').suras[66].ayat.map((a) => a.aya)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1))
    const counts = (k: string) => load(k).suras.map((s) => s.ayat.length)
    expect(counts('susi')).toEqual(counts('douri'))
    expect(counts('qunbul')).toEqual(counts('bazzi'))
    expect(counts('qalun')).toEqual(counts('warsh'))
    expect(counts('shubah')).toEqual(counts('hafs'))
  })
})

/** The length of a longest common subsequence, by the plain dynamic programme (independent of Myers's algorithm). */
function lcs(a: string[], b: string[]): number {
  const ids = new Map<string, number>()
  const id = (w: string) => ids.get(w) ?? (ids.set(w, ids.size), ids.size - 1)
  const x = Int32Array.from(a, id)
  const y = Int32Array.from(b, id)
  let prev = new Int32Array(y.length + 1)
  let cur = new Int32Array(y.length + 1)
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) cur[j] = x[i - 1] === y[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1])
    ;[prev, cur] = [cur, prev]
  }
  return prev[y.length]
}

describe('the word diff (scripts/ingest/word-diff.mjs)', () => {
  it('finds a shortest edit script and rebuilds the second text from the first', () => {
    const cases: [string, string][] = [
      ['', ''],
      ['a b c', 'a b c'],
      ['a b c', 'a x c'],
      ['a b c d', 'b c d e'],
      ['a a b a', 'a b a a'],
      ['x', ''],
      ['', 'y z'],
    ]
    for (const [s, t] of cases) {
      const a = s ? s.split(' ') : []
      const b = t ? t.split(' ') : []
      const spans = diffWords(a, b) as number[][]
      expect(applySpans(a, b, spans), `${s} → ${t}`).toEqual(b)
      const edits = spans.reduce((n, [af, at, bf, bt]) => n + (at - af) + (bt - bf), 0)
      expect(edits, `${s} → ${t}`).toBe(a.length + b.length - 2 * lcs(a, b))
    }
  })
  it('the letters level reads the Complex\'s conventions alike and keeps the letters, hamzas and small letters', () => {
    // the hamzat al-wasl: Hafs's ٱ and Warsh's alef with its mark; the sukun of either convention is not compared
    expect(lettersOf('ٱلۡحَمۡدُ')).toBe(lettersOf('ࡴ۬لْحَمْدُ'))
    // a real difference stays: مَٰلِكِ (with the dagger alif) and مَلِكِ
    expect(lettersOf('مَٰلِكِ')).not.toBe(lettersOf('مَلِكِ'))
    // the silah of the mim (a small waw) is a letter
    expect(lettersOf('عَلَيۡهِمۡ')).not.toBe(lettersOf('عَلَيۡهِمُۥ'))
    // the hamza is a letter (Warsh's ibdal)
    expect(lettersOf('يُؤۡمِنُونَ')).not.toBe(lettersOf('يُومِنُونَ'))
    // the small high sin (Qunbul's ٱلسِّرَٰطَ) is kept
    expect(lettersOf('ٱلصِّرَٰطَ')).not.toBe(lettersOf('ٱلصِّۜرَٰطَ'))
  })
})

describe.skipIf(!hasFiles)('«الفروق عن حفص»: each comparison file equals a recomputation from the two Complex files', () => {
  const hafs = hasFiles ? load('hafs') : null
  const SAMPLE = [1, 2, 18, 67, 112, 113, 114]
  it.each(mushafs.filter((m) => m.key !== 'hafs').flatMap((m) => (LEVELS as string[]).map((l) => [m.key, l] as const)))('%s, %s', (key, level) => {
    const r = load(key)
    const file = JSON.parse(fs.readFileSync(path.join(OUT, 'diff', `${key}-${level}.json`), 'utf8')) as { key: string; level: string; against: string; suras: number[][] }
    // the file is exactly what the build computes now from the two texts
    expect(file).toEqual(diffFile(hafs, r, level))
    const entry = index.mushafs.find((m) => m.key === key)!.diff![level]
    const body = fs.readFileSync(path.join(OUT, 'diff', `${key}-${level}.json`))
    expect(entry).toEqual({ bytes: body.length, v: sha(body).slice(0, 12) })
    expect(file.suras).toHaveLength(114)
    const f = at(level)
    for (let s = 0; s < 114; s++) {
      const a = suraWords(hafs!.suras[s]).map(f) as string[]
      const b = suraWords(r.suras[s]).map(f) as string[]
      const flat = file.suras[s]
      expect(flat.length % 4, `${key} ${s + 1}`).toBe(0)
      const spans: number[][] = []
      for (let i = 0; i < flat.length; i += 4) spans.push(flat.slice(i, i + 4))
      // in order, inside each sura's words, and never an empty span
      let lastA = 0
      let lastB = 0
      for (const [af, at2, bf, bt] of spans) {
        expect(af >= lastA && at2 >= af && at2 <= a.length && bf >= lastB && bt >= bf && bt <= b.length, `${key} ${s + 1}`).toBe(true)
        expect(at2 - af + bt - bf, `${key} ${s + 1}`).toBeGreaterThan(0)
        lastA = at2
        lastB = bt
      }
      // Hafs's words with the spans applied are the riwaya's (at 'letters', letter for letter: a span whose letters
      // are the same on both sides, a word split in two, is not listed)
      const rebuilt = applySpans(a, b, spans) as string[]
      if (level === 'exact') expect(rebuilt, `${key} ${s + 1}`).toEqual(b)
      else expect(rebuilt.join(''), `${key} ${s + 1}`).toBe(b.join(''))
      // and the script is a shortest one (an independent LCS), on a sample of suras
      if (SAMPLE.includes(s + 1)) {
        const edits = spans.reduce((n, [af, at2, bf, bt]) => n + (at2 - af) + (bt - bf), 0)
        const least = a.length + b.length - 2 * lcs(a, b)
        if (level === 'exact') expect(edits, `${key} ${s + 1}`).toBe(least)
        else expect(edits, `${key} ${s + 1}`).toBeLessThanOrEqual(least)
      }
    }
  }, 120_000)
  it('the gitignore keeps the comparison files out of the repository (built with the texts)', () => {
    expect(fs.readFileSync(path.join(ROOT, 'web/.gitignore'), 'utf8')).toMatch(/^public\/uthmani\/diff\/$/m)
  })
})

describe('mp3quran\'s recitations by riwaya (source و)', () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/src/config/qiraat-recitations.json'), 'utf8')) as { riwayat: Record<string, { server: string; riwayaId: number; moshaf: { ar: string } }[]> }
  it('every riwaya but Hafs, played from cdn.mp3quran.net only (the CSP\'s media-src), each moshaf under its own riwaya id', () => {
    expect(Object.keys(cfg.riwayat).sort()).toEqual(mushafs.map((m) => m.key).filter((k) => k !== 'hafs').sort())
    const csp = fs.readFileSync(path.join(ROOT, 'web/public/_headers'), 'utf8')
    expect(csp).toContain('media-src \'self\' blob: https://cdn.mp3quran.net')
    for (const [key, list] of Object.entries(cfg.riwayat)) {
      expect(list.length, key).toBeGreaterThan(0)
      for (const m of list) {
        expect(m.server.startsWith('https://cdn.mp3quran.net/'), key).toBe(true)
        expect((RIWAYA_IDS as Record<string, number[]>)[key]).toContain(m.riwayaId)
      }
    }
  })
  it('the riwaya ids name each riwaya\'s narrator in mp3quran\'s own list', () => {
    const names: Record<string, string> = { warsh: 'ورش', qalun: 'قالون', bazzi: 'البزي', qunbul: 'قنبل', douri: 'الدوري عن أبي عمرو', susi: 'السوسي', shubah: 'شعبة' }
    const file = path.join(SRC as string, 'riwayat-ar.json')
    if (!fs.existsSync(file)) return
    const list = (JSON.parse(fs.readFileSync(file, 'utf8')) as { riwayat: { id: number; name: string }[] }).riwayat
    for (const [key, ids] of Object.entries(RIWAYA_IDS as Record<string, number[]>)) for (const id of ids) expect(list.find((r) => r.id === id)?.name, `${key} ${id}`).toContain(names[key])
  })
  it.skipIf(!fs.existsSync(path.join(SRC as string, 'reciters-ar.json')))('the list is what the saved API answers give', () => {
    expect(JSON.stringify(buildRecitations(), null, 1) + '\n').toBe(fs.readFileSync(path.join(ROOT, 'web/src/config/qiraat-recitations.json'), 'utf8'))
  })
})

describe('the licence and the sources are stated', () => {
  /** A TrueType font's licence description (name ID 13, Windows English). */
  function licence(file: string): string {
    const b = fs.readFileSync(file)
    const n = b.readUInt16BE(4)
    for (let i = 0; i < n; i++) {
      const o = 12 + 16 * i
      if (b.toString('latin1', o, o + 4) !== 'name') continue
      const off = b.readUInt32BE(o + 8)
      const count = b.readUInt16BE(off + 2)
      const strings = off + b.readUInt16BE(off + 4)
      for (let j = 0; j < count; j++) {
        const r = off + 6 + 12 * j
        if (b.readUInt16BE(r) === 3 && b.readUInt16BE(r + 6) === 13) {
          const len = b.readUInt16BE(r + 8)
          const at2 = strings + b.readUInt16BE(r + 10)
          return b.subarray(at2, at2 + len).swap16().toString('utf16le')
        }
      }
    }
    return ''
  }
  it('every riwaya font carries the Complex\'s licence: use, copy and distribute free of cost, never sold or modified', () => {
    for (const m of index.mushafs) {
      const text = licence(path.join(OUT, 'fonts', m.font))
      expect(text, m.key).toContain('Permission is hereby granted, Free of Cost')
      expect(text, m.key).toMatch(/cannot be Sold, Modified/)
    }
  })
  it('the sheet says the licence in every language, and the sources page names al-Susi', () => {
    for (const l of BASE_LANGS) {
      expect(QIRAAT[l].licence.length, l).toBeGreaterThan(20)
      if (l !== 'en') expect(QIRAAT[l].licence, l).not.toBe(QIRAAT.en.licence)
    }
    // the later languages, from their packs (web/src/i18n/packs, loaded when the language is chosen)
    for (const l of PACK_LANGS) {
      const pack = JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${l}.json`), 'utf8')) as Record<string, Record<string, string>>
      const t = pack['web/src/quran/qiraat-strings.ts#QIRAAT']
      expect(t?.licence?.length, l).toBeGreaterThan(20)
      expect(t.licence, l).not.toBe(QIRAAT.en.licence)
    }
    expect(QIRAAT.ar.licence).toContain('الاستعمال والنسخ والتوزيع مجانًا، بلا بيع ولا تعديل')
    const src = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/sources.json'), 'utf8')) as { sources: { id: string; take: Record<string, string> }[] }
    expect(src.sources.find((s) => s.id === 'qurancomplex')!.take.ar).toContain('والدوري والسوسي وشعبة')
    const csv = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8')
    expect(csv).toContain('Uthmanic Qunbul, Douri and Sousi V2.0')
    expect(csv).toContain('mp3quran.net recitations by riwaya')
    expect(csv).toContain("The qira'at comparison with Hafs")
  })
  it('no machine voice reads the Quran here: the words are hidden from the screen reader; nothing speaks', () => {
    const src = fs.readFileSync(path.join(ROOT, 'web/src/quran/QiraatSheets.tsx'), 'utf8')
    expect(src).not.toMatch(/speechSynthesis|speak\(/)
    expect(src.match(/className="qr-words"[^>]*aria-hidden="true"/g)?.length).toBe(2)
  })
})
