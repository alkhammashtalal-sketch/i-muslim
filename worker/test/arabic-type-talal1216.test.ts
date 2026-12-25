import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { SUGGESTIONS } from '../../web/src/config/suggestions'

// A GUARD, not the proof of §6.3: it passes on c8f3c5830 too, and keeps what holds today from breaking. Talal's review
// of 16 December 2026, §7 rule 6 (relay/w1/topics/talal-1216-review.md): no `letter-spacing` on Arabic text, and the
// hamza letters of the display fonts each drawn as themselves. «آ ركان» itself (§6.3) was a box cutting the marks, not
// the fonts: web/e2e/spacing-talal1216.spec.ts («ink») is the check that fails on c8f3c5830 and passes now.

const ROOT = path.resolve(__dirname, '../..')
const WEB = path.join(ROOT, 'web')
const walk = (dir: string, out: string[] = []): string[] => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.(css|tsx?)$/.test(e.name)) out.push(p)
  }
  return out
}

/** Every non-zero letter-spacing the app sets, by file and the selector (CSS) or the line (TSX) it sits on, with why it
 *  never spaces Arabic letters. A new one fails until it is shown here not to touch Arabic. */
const ALLOWED: Record<string, string> = {
  // digits only (the countdown «٠٢:١٤:٣٠»): Arabic-Indic and Latin digits do not join
  'src/v2/home/wcard/wcard.css|.wc-prayer-count': 'the countdown digits',
  // the temperature «٢٠°»: digits and the degree sign
  'src/v2/home/sky/sky-top.css|.sky-temp': 'the temperature digits',
  // the Name's Latin pronunciation («al-Ḥayy»): Latin letters
  'src/v2/daily/names/name-card.css|.nc-head .ng-pron': 'the Latin pronunciation',
  // The welcome page's ayah reference (Arabic in Arabic): locked with the first screen (CLAUDE.md §8, build 17's shots),
  // so it is not changed here; written for the coordinator in the report of talal-1216 (approval needed to lift it).
  "src/v2/welcome/AyahCloud.tsx|letterSpacing: 'calc(var(--u) * 0.19)',": 'locked first screen: awaiting the coordinator',
}
const zero = (v: string) => /^(0|0px|0em|0rem|normal|initial|inherit|unset)$/.test(v.trim())

describe('guard, §7 rule 6: no letter-spacing on Arabic text', () => {
  it('every non-zero letter-spacing in web/src is one the list shows never to space Arabic letters', () => {
    const found: string[] = []
    for (const f of walk(path.join(WEB, 'src'))) {
      const rel = path.relative(WEB, f)
      const src = fs.readFileSync(f, 'utf8')
      if (f.endsWith('.css')) {
        // each rule's selector and body (comments dropped; nested @media blocks read as their own rules)
        const css = src.replace(/\/\*[\s\S]*?\*\//g, '')
        for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
          const v = /(?:^|;)\s*letter-spacing\s*:\s*([^;]+)/.exec(m[2])
          if (v && !zero(v[1])) found.push(`${rel}|${m[1].trim().replace(/\s+/g, ' ')}`)
        }
      } else {
        for (const line of src.split('\n')) {
          const v = /letterSpacing:\s*(['"`])([^'"`]*)\1/.exec(line)
          if (v && !zero(v[2])) found.push(`${rel}|${line.trim()}`)
        }
      }
    }
    for (const k of found) expect(ALLOWED, `letter-spacing on ${k}: Arabic must not be spaced (talal-1216 §7.6)`).toHaveProperty([k])
    // and the list stays honest: each entry is still in the code
    for (const k of Object.keys(ALLOWED)) expect(found, `${k} is gone: drop it from ALLOWED`).toContain(k)
  })
})

/** A WOFF 1.0 font's tables, inflated. */
function woffTables(buf: Buffer): Record<string, Buffer> {
  expect(buf.toString('latin1', 0, 4)).toBe('wOFF')
  const n = buf.readUInt16BE(12)
  const out: Record<string, Buffer> = {}
  for (let i = 0; i < n; i++) {
    const at = 44 + i * 20
    const tag = buf.toString('latin1', at, at + 4)
    const off = buf.readUInt32BE(at + 4)
    const comp = buf.readUInt32BE(at + 8)
    const orig = buf.readUInt32BE(at + 12)
    const raw = buf.subarray(off, off + comp)
    out[tag] = comp < orig ? zlib.inflateSync(raw) : raw
  }
  return out
}
/** Code point → glyph id (cmap formats 4 and 12). */
function cmapOf(cmap: Buffer): Map<number, number> {
  const map = new Map<number, number>()
  const n = cmap.readUInt16BE(2)
  for (let i = 0; i < n; i++) {
    const at = cmap.readUInt32BE(4 + i * 8 + 4)
    const format = cmap.readUInt16BE(at)
    if (format === 4) {
      const segs = cmap.readUInt16BE(at + 6) / 2
      const ends = at + 14
      const starts = ends + segs * 2 + 2
      const deltas = starts + segs * 2
      const offsets = deltas + segs * 2
      for (let s = 0; s < segs; s++) {
        const end = cmap.readUInt16BE(ends + s * 2)
        const start = cmap.readUInt16BE(starts + s * 2)
        const delta = cmap.readInt16BE(deltas + s * 2)
        const ro = cmap.readUInt16BE(offsets + s * 2)
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g = ro ? cmap.readUInt16BE(offsets + s * 2 + ro + (c - start) * 2) : c
          if (g) g = (g + delta) & 0xffff
          if (g) map.set(c, g)
        }
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(at + 12)
      for (let g = 0; g < groups; g++) {
        const start = cmap.readUInt32BE(at + 16 + g * 12)
        const end = cmap.readUInt32BE(at + 20 + g * 12)
        const gid = cmap.readUInt32BE(at + 24 + g * 12)
        for (let c = start; c <= end; c++) map.set(c, gid + c - start)
      }
    }
  }
  return map
}
/** A glyph's advance width (hmtx, with hhea's count of long metrics). */
const advanceOf = (t: Record<string, Buffer>, gid: number) => {
  const nm = t.hhea.readUInt16BE(34)
  return t.hmtx.readUInt16BE(Math.min(gid, nm - 1) * 4)
}

const FONTS = [
  ['Amiri Arabic 400', 'node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff'],
  ['Amiri Arabic 700', 'node_modules/@fontsource/amiri/files/amiri-arabic-700-normal.woff'],
  ['IBM Plex Sans Arabic 400', 'node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff'],
  ['IBM Plex Sans Arabic 600', 'node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff'],
  ['IBM Plex Sans Arabic 700', 'node_modules/@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-700-normal.woff'],
] as const
// ء آ أ ؤ إ ئ, the alef, and the hamza mark above and below
const HAMZAS = [0x621, 0x622, 0x623, 0x624, 0x625, 0x626]

describe('guard, §7 rule 6: the hamza letters in the display fonts', () => {
  for (const [name, file] of FONTS)
    it(`${name}: every hamza letter its own glyph, «أ» and «إ» as wide as the alef (no gap after them), «أ» never «آ»`, () => {
      const t = woffTables(fs.readFileSync(path.join(WEB, file)))
      const cmap = cmapOf(t.cmap)
      const alef = cmap.get(0x627)!
      expect(alef, 'alef').toBeTruthy()
      const ids = HAMZAS.map((c) => cmap.get(c))
      for (const [k, g] of ids.entries()) expect(g, `U+${HAMZAS[k].toString(16)}`).toBeTruthy()
      // six glyphs of their own: none drawn as another (the precomposed letter, never the alef with a mark by fallback)
      expect(new Set([...ids, alef]).size).toBe(HAMZAS.length + 1)
      // «أ» and «إ» advance as the alef does, within a fifth: a wider one leaves the gap of «آ ركان»
      for (const c of [0x623, 0x625]) {
        const r = advanceOf(t, cmap.get(c)!) / advanceOf(t, alef)
        expect(r, `U+${c.toString(16)} / alef`).toBeGreaterThan(0.8)
        expect(r, `U+${c.toString(16)} / alef`).toBeLessThan(1.25)
      }
    })
  it('the display stacks start with a face whose range holds every hamza letter and every letter of the suggestions', () => {
    const amiri = fs.readFileSync(path.join(WEB, 'src/styles/amiri-text.css'), 'utf8')
    const ranges = [...amiri.matchAll(/unicode-range:\s*([^;]+);/g)].map((m) => m[1])
    expect(ranges.length).toBeGreaterThanOrEqual(2)
    const inRange = (r: string, c: number) =>
      r.split(',').some((part) => {
        const [a, b] = part.trim().replace(/^U\+/i, '').split('-')
        return c >= parseInt(a, 16) && c <= parseInt(b ?? a, 16)
      })
    const t = woffTables(fs.readFileSync(path.join(WEB, FONTS[0][1])))
    const cmap = cmapOf(t.cmap)
    for (const q of SUGGESTIONS.ar)
      for (const ch of q) {
        const c = ch.codePointAt(0)!
        if (c < 0x600 || c > 0x6ff) continue
        for (const r of ranges) expect(inRange(r, c), `U+${c.toString(16)} in Amiri Arabic's range`).toBe(true)
        expect(cmap.has(c), `U+${c.toString(16)} in Amiri Arabic`).toBe(true)
      }
    // the home's display font is that face first (mihrab.css --mh-amiri)
    expect(fs.readFileSync(path.join(WEB, 'src/v2/home/mihrab/mihrab.css'), 'utf8')).toMatch(/--mh-amiri: 'Amiri Arabic',/)
  })
})

// The app's Naskh is registered as «Amiri Arabic» (styles/amiri-text.css); no face is named «Amiri» alone. A rule that asks
// for the bare name draws its text in the phone's own serif (Geeza Pro on the iPhone, another on Android, another on
// GitHub), and until 25 December 2026 that was a hadith, the rain's, with the texts a share card quotes and the ayat quoted
// in Ibn Kathir's English (CLAUDE.md §8: ayat and hadiths in Amiri).
/** Seven titles named it too (the builder's three, the share cards' two, «صمّم صفحتك», the sky's window), though their
 *  design is in Amiri (relay/w1/0072-add256.md, the step's title): in the app's face since the review of gate-rest-1225. */
const TITLES = [
  'src/v2/cards/cards-fan.css|.cd-card-title',
  'src/v2/cards/cards-fan.css|.cd-pick-title',
  'src/v2/home/builder/builder.css|.bd-confirm-t',
  'src/v2/home/builder/builder.css|.bd-h',
  'src/v2/home/builder/builder.css|.bd-title',
  'src/v2/home/sky/look-settings.css|.v2-build-title',
  'src/v2/home/sky/sky-top.css|.sky-viewer-head h2',
]

describe('guard: the texts of the sources in the face the app has', () => {
  const rules = walk(path.join(WEB, 'src'))
    .filter((f) => f.endsWith('.css'))
    .flatMap((f) =>
      [...fs.readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
        at: `${path.relative(WEB, f)}|${m[1].trim().replace(/\s+/g, ' ')}`,
        faces: (m[2].match(/(?:^|[;\s])font-family:\s*([^;]+)/)?.[1] ?? '').split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')),
      })),
    )
  it('no rule names «Amiri» alone; the seven titles that did have the face of the texts', () => {
    const bare = rules.filter((r) => r.faces.includes('Amiri') && !r.faces.slice(0, r.faces.indexOf('Amiri')).includes('Amiri Arabic'))
    expect(bare.map((r) => r.at)).toEqual([])
    for (const at of TITLES) expect(rules.find((r) => r.at === at)?.faces, at).toEqual(['var(--font-text)'])
  })
  it('the rain’s hadith, a card’s quoted text and ayah, and the ayat in Ibn Kathir’s English: --font-text', () => {
    for (const at of ['src/v2/home/sky/sky-top.css|.sky-rain-text', 'src/v2/cards/cards-fan.css|.cd-card-quote', "src/v2/reading/reading.css|.rd-qf p[lang='ar']", "src/v2/daily/names/name-card.css|.nc-qf p[lang='ar']"])
      expect(rules.find((r) => r.at === at)?.faces, at).toEqual(['var(--font-text)'])
    expect(rules.find((r) => r.at === 'src/v2/cards/cards-fan.css|.cd-card-ayah')?.faces).toEqual(['Cards Hafs', 'var(--font-text)'])
    // Ibn Kathir's paragraphs carry lang="ar" (format.ts arabicBlockLang) and dir="auto": a rule on dir="rtl" never met one
    expect(fs.readFileSync(path.join(WEB, 'src/quran/AyahSheet.tsx'), 'utf8')).toContain('<p key={i} dir="auto" lang={arabicBlockLang(b.text)}>')
  })
})
