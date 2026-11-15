// Add-on 0072-add104 §1: the two illuminated designs (web/src/v2/cards/illuminated.ts, model.ts) in every set.
//   - «تذهيب» and «ورق الذهب» are designs of STYLES, named in the ten languages (Arabic and English as Talal named them);
//   - the art: the crops of CMA 1924.746.1.b as approved in r3, drawn at one uniform scale at the three sizes, never
//     reaching the Fatiha panel, the cartouche the same at the three, and shipped lossless;
//   - an ayah longer than the cartouche is cut after a waqf mark (ۗ ۘ ۚ, then ۖ), never inside a word, never at ۙ or ۛ,
//     in these two designs alone; Ayat al-Kursi in two after «بِإِذْنِهِ ۚ» as in r3; every part joined is the ayah;
//   - every other kind (a quote, the app's explanation, an answer, a meaning in a Latin script, Urdu) laid out within
//     the cartouche's room as in the other designs: whole sentences, joined back to the text exactly.
// The fit of each card in the real faces, the contrast, the gaps and the ayah's size are measured by Playwright
// (web/e2e/v2-0072-cards-illuminated.spec.ts); here the layout with a measure by the letter.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isnadEnd, layoutOf, layoutSectionX, MIN_SCALE, soundCut, spansOf, STYLES, type Block, type Measure, type Section } from '../../web/src/v2/cards/model'
import { ART, illShape, illSizes, isIlluminated, katibehFor, type IllStyle } from '../../web/src/v2/cards/illuminated'
import { R7_STYLES } from '../../web/src/v2/cards/designs-r7'
import { CARDS } from '../../web/src/v2/cards/strings'
import { SIZES } from '../../web/src/v2/cards/model'
import { hadithLines } from './hadith-data'

const ROOT = path.resolve(import.meta.dirname, '../..')
const QURAN = path.join(ROOT, 'data/processed/quran.jsonl')
const HADITH = path.join(ROOT, 'data/processed/hadith.jsonl')
// Source (أ)'s text of al-Baqara 255 and 2, as D1 has them.
const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
const BAQARA_2 = 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ'
const ayah = (text: string): Block => ({ kind: 'ayah', text, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني' })
const sec = (blocks: Block[], heading = 'الآية'): Section => ({ id: 's', label: heading, heading, blocks })

/** The cartouche of a design measured by the letter (its body's width and height, the sizes of illuminated.ts): the
 *  ayah in Hafs about 0.19 of its size a letter (Ayat al-Kursi, 413 letters, is 3,468 px at 44 px in the real face),
 *  Amiri about 0.2, a Latin or Urdu text about 0.5 of its size a letter; and the place, source and by-lines. */
function illMeasure(style: IllStyle, splitAyah = true): Measure {
  const z = illSizes(style)
  const b = illShape(style, 'post', 1080, 1440).body
  const width = b.x1 - b.x0
  const lines = (text: string, perLetter: number) => text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil((p.length * perLetter) / width)), 0)
  const at = (block: Block, text: string, s: number) => {
    if (block.kind === 'ayah') return lines(text, z.ayah * 0.19 * s) * z.ayah * z.ayahLh * s + (z.refGap + z.ref * 1.4 + 2 + z.ref * 0.8 * 1.4) * s
    const latin = block.lang !== 'ar'
    const px = block.kind === 'explain' ? (latin ? z.latin : z.explain) : latin ? z.latin : block.big ? z.bigQuote : z.txt
    const body = lines(text, px * (latin ? 0.5 : 0.2) * s) * px * (latin ? 1.55 : 1.6) * s
    return body + (z.refGap + z.ref * 0.9 * 1.4 + z.ref * 0.8 * 1.4 + z.label * 1.4) * s
  }
  const room = b.bottom - b.top
  return {
    room,
    gap: z.gap,
    splitAyah,
    piece: (block, text) => at(block, text, 1),
    fits: (block, text) => {
      for (let s = 1; s >= MIN_SCALE - 1e-9; s -= 0.02) if (at(block, text, s) <= room) return true
      return false
    },
  }
}

/** The three first designs on the post (./draw.ts spec: the text box, the heading in «المخطوطة»'s flow, the ayah's
 *  size and leading), the ayah in the Complex's face cut after its waqf marks as in the seven (add-on 0072-add114). */
function classicMeasure(style: 'manuscript' | 'paper' | 'geometry'): Measure {
  const z = { manuscript: { width: 820, room: 960 - 81.6, big: 66, lh: 1.7 }, paper: { width: 860, room: 1020, big: 72, lh: 1.65 }, geometry: { width: 800, room: 1040, big: 70, lh: 1.6 } }[style]
  const at = (text: string, s: number) => text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil((p.length * z.big * 0.19 * s) / z.width)), 0) * z.big * z.lh * s + 120 * s
  return {
    room: z.room,
    gap: 60,
    splitAyah: true,
    piece: (_block, text) => at(text, 1),
    fits: (_block, text) => {
      for (let s = 1; s >= MIN_SCALE - 1e-9; s -= 0.02) if (at(text, s) <= z.room) return true
      return false
    },
  }
}

/** Where a cut may fall in an ayah: right after a waqf mark of ۗ ۘ ۚ ۖ and the space after it. */
const cutOk = (text: string, at: number) => text[at - 1] === ' ' && /[ۖۗۘۚ]/.test(text[at - 2]) && text[at] !== ' '

describe('the two designs: in STYLES, named in the ten languages', () => {
  it('ten designs, none removed: the three, «تذهيب» and «ورق الذهب», and the five of r7, «تشجير» as r8 drew it (add-ons 0072-add107, 0072-add110); and the ten of add-on 0072-add162 §٤ after them, twenty (add-on 0072-add163 §٤)', () => {
    expect(STYLES).toEqual(['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic', 'sadu', 'ruqaa', 'night', 'mihrab', 'marble', 'desert', 'simple', 'dawn', 'oasis', 'nastaliq'])
    expect(STYLES.filter(isIlluminated)).toEqual(['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'])
    expect(R7_STYLES).toEqual(['tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'])
    expect(STYLES.map((x) => CARDS.ar[x])).toEqual(['المخطوطة', 'الورق', 'الهندسة', 'تذهيب', 'ورق الذهب', 'تشجير', 'النجمة المملوكية', 'زليج', 'إزنيق', 'كوفي', 'السدو', 'الرقعة', 'الليل', 'المحراب', 'الرخام', 'الصحراء', 'البسيط', 'الفجر', 'الواحة', 'النستعليق'])
    expect(STYLES.map((x) => CARDS.en[x])).toEqual(['Manuscript', 'Paper', 'Geometry', 'Illumination', 'Gold leaf', 'Floral Gilding', 'Mamluk Star', 'Zellige', 'Iznik', 'Kufic', 'Sadu weave', 'Ruqʿa', 'Night', 'Mihrab', 'Marble', 'Desert', 'Simple', 'Dawn', 'Oasis', 'Nastaliq'])
    for (const [lang, s] of Object.entries(CARDS)) {
      const names = STYLES.map((x) => s[x].trim())
      expect(names.every(Boolean), lang).toBe(true)
      expect(new Set(names).size, lang).toBe(20)
      expect(s.stylePreview, lang).toContain('{name}')
    }
    expect(Object.keys(CARDS).sort()).toEqual(['ar', 'bn', 'en', 'es', 'fr', 'hi', 'id', 'ms', 'tr', 'ur'])
  })
})

/** Width and height of a lossless WebP (its VP8L header), or null for any other kind. */
function webpLossless(file: string): { w: number; h: number } | null {
  const b = fs.readFileSync(file)
  if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP' || b.toString('latin1', 12, 16) !== 'VP8L' || b[20] !== 0x2f) return null
  const bits = b.readUInt32LE(21)
  return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 }
}

describe('the art: r3’s crops of CMA 1924.746.1.b, as they are, at one scale', () => {
  const FATIHA = [2150, 4170]
  for (const style of ['tadhhib', 'goldleaf'] as const) {
    const a = ART[style]
    const file = path.join(ROOT, 'web/public', a.src)
    it(`${style}: the crop is a lossless WebP inside the full image, the Fatiha panel never in it`, () => {
      const dim = webpLossless(file)
      expect(dim).not.toBeNull()
      expect(a.origin[1] + dim!.h <= FATIHA[0] || a.origin[1] >= FATIHA[1]).toBe(true)
      expect(a.origin[0] + dim!.w).toBeLessThanOrEqual(3941)
      expect(a.origin[1] + dim!.h).toBeLessThanOrEqual(6335)
      expect(fs.statSync(file).size).toBeLessThan(3_000_000)
    })
    it(`${style}: each size takes a part of the crop at the same uniform scale, the cartouche the same on the three`, () => {
      const dim = webpLossless(file)!
      const post = illShape(style, 'post', SIZES.post.w, SIZES.post.h)
      for (const shape of ['post', 'story', 'square'] as const) {
        const { w: W, h: H } = SIZES[shape]
        const x = illShape(style, shape, W, H)
        // uniform: the same scale across and down, and r3's
        expect(W / x.sw).toBeCloseTo(a.scale, 6)
        expect(H / x.sh).toBeCloseTo(a.scale, 6)
        // inside the crop (a part of a pixel at the edge, from r3's fractional crop)
        expect(x.sx).toBeGreaterThanOrEqual(0)
        expect(x.sy).toBeGreaterThanOrEqual(0)
        expect(x.sx + x.sw).toBeLessThanOrEqual(dim.w + 0.5)
        expect(x.sy + x.sh).toBeLessThanOrEqual(dim.h + 0.5)
        // the body, the crown over it and the foot under it, on the card
        expect(x.body.x1 - x.body.x0).toBe(post.body.x1 - post.body.x0)
        expect(x.body.bottom - x.body.top).toBe(post.body.bottom - post.body.top)
        expect(x.body.top).toBeGreaterThan(0)
        expect(x.body.bottom).toBeLessThan(H)
        expect(x.crown.y1).toBeLessThan(x.body.top)
        expect(x.foot.y0).toBeGreaterThan(x.body.bottom)
        // the cartouche lies where the crop puts it: its shift equals the crop's, at the scale
        expect(Math.abs(x.body.top - post.body.top - (post.sy - x.sy) * a.scale)).toBeLessThan(1)
      }
    })
  }
  it('the image and Katibeh are in the components register, Katibeh self-hosted with its licence', () => {
    const csv = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8')
    expect(csv).toMatch(/^image,.*1924\.746\.1\.b.*CC0/m)
    expect(csv).toMatch(/^font,"Katibeh.*Open Font License/m)
    expect(fs.existsSync(path.join(ROOT, 'web/src/v2/cards/fonts/Katibeh-Regular.woff2'))).toBe(true)
    expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/cards/fonts/Katibeh-OFL.txt'), 'utf8')).toContain('SIL Open Font License, Version 1.1')
  })
})

describe('the five of r7: their frames on the card at the three sizes, their art and faces', () => {
  for (const style of R7_STYLES)
    it(`${style}: the text's frame and the two slots inside the card, apart from each other`, () => {
      for (const shape of ['post', 'story', 'square'] as const) {
        const { w: W, h: H } = SIZES[shape]
        const x = illShape(style, shape, W, H)
        expect(x.draw, shape).toBeTypeOf('function')
        expect(x.body.x0).toBeGreaterThanOrEqual(90)
        expect(x.body.x1).toBeLessThanOrEqual(990)
        expect(x.body.top).toBeGreaterThan(40)
        expect(x.body.bottom).toBeLessThan(H - 40)
        // room enough for a few lines of the ayah at its least size
        expect(x.body.x1 - x.body.x0, shape).toBeGreaterThanOrEqual(400)
        expect(x.body.bottom - x.body.top, shape).toBeGreaterThanOrEqual(300)
        for (const sl of [x.crown, x.foot]) {
          expect(sl.y1 - sl.y0, shape).toBeGreaterThanOrEqual(28)
          expect(sl.w, shape).toBeGreaterThanOrEqual(120)
          // a slot never runs into the text's frame
          expect(sl.y1 < x.body.top - 10 || sl.y0 > x.body.bottom + 10, `${shape} ${sl.y0}–${sl.y1}`).toBe(true)
          expect(sl.y1, shape).toBeLessThan(H - 30)
        }
        expect([x.ink, x.srcInk, x.qrInk, x.qrTile].every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true)
      }
    })
  it('«تشجير»: CMA 1924.746.1.a at the cards\' scale, lossless, holding the three sizes', () => {
    const dim = webpLossless(path.join(ROOT, 'web/public/art/cards/cards-tashjir.webp'))
    expect(dim).toEqual({ w: 1080, h: 1929 })
    for (const shape of ['post', 'story', 'square'] as const) {
      const x = illShape('tashjir', shape, SIZES[shape].w, SIZES[shape].h)
      expect(x.sy + SIZES[shape].h, shape).toBeLessThanOrEqual(1929)
      // the shamsa (its frame) where the crop puts it: the same place on the page at the three sizes
      expect(x.body.top + x.sy, shape).toBe(illShape('tashjir', 'post', 1080, 1440).body.top + 360)
    }
  })
  it('«تشجير»: the shamsa\'s mask shipped as r8 made it (8-bit, grey in RGBA, 1080 × 1440, 0 outside, 255 inside, 128 and 170 its feather)', () => {
    const file = path.join(ROOT, 'web/public/art/cards/cards-tashjir-mask.png')
    const b = fs.readFileSync(file)
    expect(crypto.createHash('sha256').update(b).digest('hex').startsWith('776a3945')).toBe(true)
    expect([b.readUInt32BE(16), b.readUInt32BE(20), b[24], b[25]]).toEqual([1080, 1440, 8, 6]) // RGBA, its three channels the same grey, opaque
    // the text's frame, its number and its name inside the mask's box (x 221–835, y 50–900 on the post), shifted with
    // the crop on the story and the square
    for (const shape of ['post', 'story', 'square'] as const) {
      const x = illShape('tashjir', shape, SIZES[shape].w, SIZES[shape].h)
      const dy = 360 - x.sy
      for (const r of [x.body, { x0: x.crown.cx - x.crown.w / 2, x1: x.crown.cx + x.crown.w / 2, top: x.crown.y0, bottom: x.crown.y1 }, { x0: x.foot.cx - x.foot.w / 2, x1: x.foot.cx + x.foot.w / 2, top: x.foot.y0, bottom: x.foot.y1 }]) {
        expect(r.x0, shape).toBeGreaterThanOrEqual(221)
        expect(r.x1, shape).toBeLessThanOrEqual(835)
        expect(r.top - dy, shape).toBeGreaterThanOrEqual(50)
        expect(r.bottom - dy, shape).toBeLessThanOrEqual(900)
      }
      expect([x.ink, x.srcInk]).toEqual(['#ffffff', '#ffffff'])
      expect(x.shadow).toBeNull()
    }
  })
  it('«زليج»: the dado a lossless cut of plate XLIX, drawn at 1.4 over the card\'s last 234 px', () => {
    expect(webpLossless(path.join(ROOT, 'web/public/art/cards/cards-zellige-dado.webp'))).toEqual({ w: 772, h: 168 })
    expect(1080 / 1.4).toBeLessThanOrEqual(772)
    expect(234 / 1.4).toBeLessThanOrEqual(168)
  })
  it('the short lines\' faces self-hosted with their licences, and in the components register with the art', () => {
    for (const [file, lic] of [
      ['ScheherazadeNew-Medium.ttf', 'ScheherazadeNew-OFL.txt'],
      ['ReemKufi-Regular.ttf', 'ReemKufi-OFL.txt'],
      ['BouazziMaghribi-Regular.ttf', 'BouazziMaghribi-OFL.txt'],
    ]) {
      expect(fs.existsSync(path.join(ROOT, 'web/src/v2/cards/fonts', file)), file).toBe(true)
      expect(fs.readFileSync(path.join(ROOT, 'web/src/v2/cards/fonts', lic), 'utf8')).toContain('SIL Open Font License, Version 1.1')
    }
    const csv = fs.readFileSync(path.join(ROOT, 'docs/COMPONENTS.csv'), 'utf8')
    for (const re of [/^image,.*1924\.746\.1\.a.*CC0/m, /^image,.*Alhambra.*plate XLIX.*Public domain/m, /^font,"Scheherazade New Medium/m, /^font,"Reem Kufi/m, /^font,"Bouazzi Maghribi/m]) expect(csv).toMatch(re)
  })
})

describe('an ayah longer than the cartouche: cut after a waqf mark, in the art designs alone', () => {
  it('spansOf: cuts only after ۗ ۘ ۚ (then ۖ), the parts joined the ayah; whole when it fits or in another design', () => {
    const fits = (t: string) => t.length <= 220
    const spans = spansOf(ayah(KURSI), fits, true)
    expect(spans.length).toBeGreaterThan(1)
    expect(spans.map(([a, b]) => KURSI.slice(a, b)).join('')).toBe(KURSI)
    for (const [a] of spans.slice(1)) expect(cutOk(KURSI, a), KURSI.slice(a - 12, a)).toBe(true)
    expect(spansOf(ayah(KURSI), fits, false)).toEqual([[0, KURSI.length]])
    expect(spansOf(ayah(KURSI), () => true, true)).toEqual([[0, KURSI.length]])
  })
  it('first at the marks where stopping is good (ۗ ۘ ۚ); ۖ only for a part still too long', () => {
    const strong = spansOf(ayah(KURSI), (t) => t.length <= 150, true)
    for (const [a] of strong.slice(1)) expect(KURSI[a - 2]).not.toBe('ۖ')
    const weak = spansOf(ayah(KURSI), (t) => t.length <= 60, true)
    expect(weak.slice(1).some(([a]) => KURSI[a - 2] === 'ۖ')).toBe(true)
  })
  it('never at ۛ (the paired marks) nor ۙ: al-Baqara 2 stays whole', () => {
    expect(spansOf(ayah(BAQARA_2), (t) => t.length <= 20, true)).toEqual([[0, BAQARA_2.length]])
  })
  // Add-on 0072-add162 §1: «ورق الذهب»'s body ends above the leaf's lower dark speck (illuminated.ts), so r3's cut in
  // two is asserted for «تذهيب» alone; in «ورق الذهب» the ayah is cut after waqf marks only, joined back letter for letter.
  it('goldleaf: Ayat al-Kursi cut after waqf marks only, its parts joined the ayah', () => {
    const x = layoutSectionX(sec([ayah(KURSI)]), illMeasure('goldleaf'))
    expect(x.fits).toBe(true)
    const parts = x.cards.flat().map((p) => p.text)
    expect(parts.length).toBeGreaterThanOrEqual(2)
    expect(parts.join('')).toBe(KURSI)
    let at = 0
    for (const p of parts.slice(0, -1)) {
      at += p.length
      expect(cutOk(KURSI, at)).toBe(true)
    }
  })
  for (const style of ['tadhhib'] as const)
    it(`${style}: Ayat al-Kursi on two cards, cut after «بِإِذْنِهِ ۚ» as in r3; one card in «المخطوطة»’s rule`, () => {
      const x = layoutSectionX(sec([ayah(KURSI)]), illMeasure(style))
      expect(x.fits).toBe(true)
      expect(x.cards).toHaveLength(2)
      const [p1, p2] = x.cards.map((c) => c[0])
      expect(p1.text.trim().endsWith('بِإِذْنِهِ ۚ')).toBe(true)
      expect(p2.text.startsWith('يَعْلَمُ')).toBe(true)
      expect(p1.text + p2.text).toBe(KURSI)
      expect([p1.part, p1.parts, p1.last, p2.part, p2.last]).toEqual([1, 2, false, 2, true])
      // the same measure without the cut: one card, the ayah whole (drawn smaller)
      const whole = layoutSectionX(sec([ayah(KURSI)]), illMeasure(style, false))
      expect(whole.cards.flat().map((p) => p.text)).toEqual([KURSI])
    })
  it('the parts as even as the marks allow, not full cards and a short last one', () => {
    const m = illMeasure('goldleaf')
    const x = layoutSectionX(sec([ayah(KURSI)]), { ...m, room: m.room * 0.62 })
    const lens = x.cards.map((c) => c[0].text.length)
    expect(lens.join('')).not.toBe('')
    expect(Math.min(...lens) / Math.max(...lens)).toBeGreaterThan(0.45)
  })
  it.skipIf(!fs.existsSync(QURAN))('every one of the 6,236 ayat in the ten designs: whole, or cut only after a waqf mark, joined back letter for letter', () => {
    const tally = { whole: 0, cut: 0, out: 0 }
    for (const line of fs.readFileSync(QURAN, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const t = (JSON.parse(line) as { text: string }).text
      for (const style of STYLES) {
        // the ten of ./styles lay an ayah out as the three do (their measure at «الورق»'s, the narrowest of their kind)
        const x = layoutSectionX(sec([ayah(t)]), style === 'manuscript' || style === 'paper' || style === 'geometry' ? classicMeasure(style) : isIlluminated(style) ? illMeasure(style) : classicMeasure('paper'))
        const pieces = x.cards.flat()
        expect(pieces.map((p) => p.text).join('')).toBe(t)
        let at = 0
        for (const p of pieces.slice(0, -1)) {
          at += p.text.length
          expect(cutOk(t, at), t.slice(at - 12, at + 4)).toBe(true)
        }
        if (style === 'tadhhib') tally[!x.fits ? 'out' : pieces.length > 1 ? 'cut' : 'whole']++
      }
    }
    expect(tally.whole + tally.cut + tally.out).toBe(6236)
    // al-Baqara 282, the longest, is cut too: no ayah is left out of the cards.
    expect(tally.out).toBe(0)
  })
})

describe('every other kind within the cartouche: whole sentences, joined back exactly', () => {
  const saadi =
    'هذه الآية الكريمة أعظم آيات القرآن وأفضلها وأجلها، وذلك لما اشتملت عليه من الأمور العظيمة والصفات الكريمة. فأخبر تعالى عن نفسه الكريمة بأن { لا إله إلا هو، الحي القيوم } أي: لا معبود بحق سواه. فهو الإله الحق الذي تتعين أن توجه جميع أنواع العبادة والطاعة والتأله له تعالى. لكماله وكمال صفاته وعظيم نعمه.'
  const en = 'Allah - there is no deity except Him, the Ever-Living, the Sustainer of [all] existence. Neither drowsiness overtakes Him nor sleep. To Him belongs whatever is in the heavens and whatever is on the earth. Who is it that can intercede with Him except by His permission?'
  const ur = 'اللہ، جس کے سوا کوئی معبود نہیں، زندہ ہے، سب کو تھامنے والا ہے۔ اسے نہ اونگھ آتی ہے نہ نیند۔ اسی کا ہے جو کچھ آسمانوں میں ہے اور جو کچھ زمین میں ہے۔ کون ہے جو اس کے پاس اس کی اجازت کے بغیر سفارش کرے؟'
  const kinds: [string, Block][] = [
    ['a quote (al-Saʿdi)', { kind: 'quote', text: saadi.repeat(3), lang: 'ar', dir: 'rtl', by: 'سورة البقرة ✦ ٢٥٥', source: 'تفسير السعدي ✦ المصحف الإلكتروني' }],
    ['a hadith in the large face', { kind: 'quote', text: 'إنما الأعمال بالنيات، وإنما لكل امرئ ما نوى. فمن كانت هجرته إلى الله ورسوله فهجرته إلى الله ورسوله.', lang: 'ar', dir: 'rtl', by: 'صحيح ✦ متفق عليه', source: 'موسوعة الأحاديث النبوية', big: true }],
    ['the app’s explanation (an answer)', { kind: 'explain', title: 'شرح مبسّط', text: saadi.repeat(2), lang: 'ar', dir: 'rtl', note: 'شرح مولّد من النصوص أعلاه' }],
    ['a meaning in a Latin script', { kind: 'quote', text: en.repeat(2), lang: 'en', dir: 'ltr', by: 'سورة البقرة ✦ ٢٥٥', source: 'Sahih International' }],
    ['a meaning in Urdu', { kind: 'quote', text: ur.repeat(2), lang: 'ur', dir: 'rtl', by: 'سورة البقرة ✦ ٢٥٥', source: 'مولانا محمد جوناگڑھی' }],
    ['an ayah with its meaning (English)', { ...ayah(KURSI), meaning: { text: en, lang: 'en', dir: 'ltr', by: 'Sahih International' } } as Block],
  ]
  for (const style of ['tadhhib', 'goldleaf', ...R7_STYLES] as const)
    for (const [name, b] of kinds)
      it(`${style}: ${name}`, () => {
        const m = illMeasure(style)
        const x = layoutSectionX(sec([b], 'القسم'), m)
        expect(x.fits).toBe(true)
        const pieces = x.cards.flat()
        // an ayah with its meaning that one card cannot hold: the ayah, then its meaning as a quote of its own
        // (or both on one card, where the frame is large: the meaning stays in its ayah's block)
        const texts = b.kind === 'ayah' && b.meaning ? (pieces.some((p) => p.block.kind === 'quote') ? [KURSI, b.meaning.text] : [KURSI]) : [b.text]
        expect(pieces.map((p) => p.text).join('')).toBe(texts.join(''))
        // each card within the room at the base size, or one text alone drawn smaller
        for (const c of x.cards) {
          const h = c.reduce((s, p, i) => s + (i ? m.gap : 0) + m.piece(p.block, p.text, p.first, sec([b])), 0)
          if (c.length > 1 || c[0].units > 1) expect(h).toBeLessThanOrEqual(m.room)
          else expect(m.fits(c[0].block, c[0].text, c[0].first, sec([b]))).toBe(true)
        }
      })
})

describe('Katibeh for the lines of Arabic script, the interface’s face for another', () => {
  it('Arabic and Urdu in Katibeh; English, mixed lines, Bengali and Hindi not', () => {
    for (const t of ['سورة البقرة ✦ ٢٥٥', '١ من ٢', 'تفسير السعدي ✦ المصحف الإلكتروني', 'مولانا محمد جوناگڑھی', '«مسلم»']) expect(katibehFor(t), t).toBe(true)
    for (const t of ['Sahih International', 'مسلم ✦ App Store', '3 / 8', 'সূরা', 'सूरह', 'Text in Arabic']) expect(katibehFor(t), t).toBe(false)
  })
})

// Decision 75 §1 (the review of add-on 0072-add171): where the first card would end on the matn's first word or two (or
// on a word that opens a clause), it ends where the matn starts instead, before its «, and the matn begins the next card
// (../../web/src/v2/cards/model.ts soundCut); a first card that ended well is as it was.
/** The isnad alone on the first card only as decision 75 allows it: the cut before it ended badly, and the next card
 *  begins with the matn. */
function isnadAlone(text: string, pieces: { text: string }[], old: { text: string }[]): boolean {
  return pieces[0].text.length === isnadEnd(text) && !soundCut(text, old[0].text.length) && pieces.length > 1
}
describe('a hadith: its isnad never alone on a card, the matn from the same card (add-on 0072-add111 §1; decision 75)', () => {
  const ARKAN =
    'عَنْ عَبْدِ اللهِ بنِ عُمَر رضي الله عنهما قال: قال رسولُ الله صلى الله عليه وسلم: «بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ: شَهَادَةِ أَنْ لَا إِلَهَ إِلَّا اللهُ، وَأَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ، وَإِقَامِ الصَّلَاةِ، وَإِيتَاءِ الزَّكَاةِ، وَحَجِّ الْبَيْتِ، وَصَوْمِ رَمَضَانَ».'
  const hadith = (text: string): Block => ({ kind: 'quote', text, lang: 'ar', dir: 'rtl', by: 'صحيح ✦ متفق عليه', source: 'موسوعة الأحاديث النبوية', big: true })
  it('the isnad ends at the matn\'s «', () => {
    expect(ARKAN.slice(0, isnadEnd(ARKAN)).trim().endsWith('وسلم:')).toBe(true)
  })
  it('with no « near its start, the isnad runs over its chain of «قال: أخبرني …» to the colon the matn follows', () => {
    // al-Hudaybiya (HadeethEnc 66342), its opening: the first card was the isnad alone, cut after «قالا:»
    const t = 'عَنْ مَعْمَرٍ قَالَ: أَخْبَرَنِي الزُّهْرِيُّ قَالَ: أَخْبَرَنِي عُرْوَةُ بْنُ الزُّبَيْرِ عَنِ الْمِسْوَرِ بْنِ مَخْرَمَةَ وَمَرْوَانَ، قَالَا: خَرَجَ رَسُولُ اللَّهِ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ زَمَنَ الْحُدَيْبِيَةِ.'
    const end = isnadEnd(t)
    expect(t.slice(0, end).trim().endsWith('قَالَا:')).toBe(true)
    expect(t.slice(end).startsWith('خَرَجَ')).toBe(true)
    // a narrated matn after the first colon: the isnad ends there
    const u = 'عن أم عطية رضي الله عنها قالت: كنا نؤمر أن نخرج يوم العيد: حتى نخرج البكر من خدرها.'
    expect(u.slice(0, isnadEnd(u)).trim().endsWith('قالت:')).toBe(true)
  })
  for (const style of STYLES.filter(isIlluminated))
    it(`${style}: the first card holds the isnad and the matn's first words; a long matn goes on over cards`, () => {
      // a frame small enough that the whole hadith needs two cards
      const m = illMeasure(style)
      const small = { ...m, room: m.room * 0.55 }
      const s1 = sec([hadith(ARKAN)])
      const x = layoutSectionX(s1, small)
      const pieces = x.cards.flat()
      expect(pieces.map((p) => p.text).join('')).toBe(ARKAN)
      // the first card held «بُنِيَ الْإِسْلَامُ», the matn's first two words: it ends before its « now (decision 75)
      const old = layoutOf(s1, small, false).cards.flat()
      expect(old[0].text.length).toBeGreaterThan(isnadEnd(ARKAN) + 4)
      expect(isnadAlone(ARKAN, pieces, old) || pieces[0].text.length > isnadEnd(ARKAN) + 4).toBe(true)
      if (pieces[0].text.length === isnadEnd(ARKAN)) expect(pieces[1].text.startsWith('«بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ:')).toBe(true)
    })
  it.skipIf(!fs.existsSync(HADITH))('every Arabic hadith of HadeethEnc: no card with the isnad alone but as decision 75 allows it, the text joined back letter for letter', () => {
    let n = 0
    let out = 0
    let alone = 0
    for (const line of hadithLines('ar')) {
      if (!line.trim()) continue
      const h = JSON.parse(line) as { lang: string; hadeeth?: string }
      if (h.lang !== 'ar' || !h.hadeeth) continue
      n++
      const s1 = sec([hadith(h.hadeeth)])
      const x = layoutSectionX(s1, illMeasure('tadhhib'))
      if (!x.fits) {
        out++
        continue
      }
      const pieces = x.cards.flat()
      expect(pieces.map((p) => p.text).join('')).toBe(h.hadeeth)
      const lock = isnadEnd(h.hadeeth)
      if (lock && pieces[0].text.length <= lock) {
        expect(isnadAlone(h.hadeeth, pieces, layoutOf(s1, illMeasure('tadhhib'), false).cards.flat()), h.hadeeth.slice(0, 80)).toBe(true)
        alone++
      } else if (lock) expect(pieces[0].text.length, h.hadeeth.slice(0, 80)).toBeGreaterThan(lock)
    }
    expect(n).toBeGreaterThan(1000)
    // decision 75: a few, each where the cut before it ended on the matn's first words
    expect(alone).toBeLessThan(n * 0.05)
    // a hadith no card holds is left out of its set, never cut off: under 2% here
    expect(out / n).toBeLessThan(0.02)
  })
})

// Add-on 0072-add134: the isnad of a narrative hadith ended at the Prophet's first quoted words, so all before them
// (133 characters in HadeethEnc 4182) could not be cut, and the hadith was left off «تشجير» at every size.
describe('a narrative hadith: its isnad ends at its narrator’s «قال:» (add-on 0072-add134)', () => {
  // HadeethEnc 4182 and 10108 (Arabic), their texts as stored.
  const H4182 =
    'عن أبي هريرة رضي الله عنه قال: جاء رجل إلى رسول الله صلى الله عليه وسلم فقال: يا رسول الله، مَنْ أحقُّ الناس بِحُسن صَحَابَتِي؟ قال: «أمك» قال: ثم مَنْ ؟ قال: «أمك»، قال: ثم مَنْ؟ قال: «أمك»، قال: ثم مَنْ؟ قال: «أبوك». متفق عليه. وفي رواية: يا رسول الله، مَنْ أحقُّ بحُسْنِ الصُّحْبَةِ؟ قال: «أمك، ثم أمك، ثم أمك، ثم أباك، ثم أدْنَاك أدْنَاك».'
  const H10108 =
    'عن أبي ذر رضي الله عنه قال: قال رسول الله صلى الله عليه وسلم : «إِذَا صُمْتَ مِنَ الشَّهْرِ ثَلاَثاً، فَصُمْ ثَلاَثَ عَشْرَةَ، وَأرْبَعَ عَشْرَةَ، وَخَمْسَ عَشْرَةَ». \nعن قتادة بن ملحان رضي الله عنه قال: كانَ رسولُ اللهِ صلى الله عليه وسلم يَأمُرُنَا بِصِيَامِ أيَّامِ البِيضِ: ثَلاثَ عَشْرَةَ، وَأرْبَعَ عَشْرَةَ، وَخَمْسَ عَشْرَةَ. \nعن ابن عباس رضي الله عنهما قال: كانَ رسولُ اللهِ صلى الله عليه وسلم لاَ يُفْطِرُ أيَّامَ البِيضِ في حَضَرٍ وَلاَ سَفَرٍ.'
  const hadith = (text: string): Block => ({ kind: 'quote', text, lang: 'ar', dir: 'rtl', by: 'صحيح ✦ متفق عليه', source: 'موسوعة الأحاديث النبوية', big: true })
  /** A card that holds `n` letters, at any size (a text over it fits no card). */
  const byLetters = (n: number): Measure => ({ room: n, gap: 0, piece: (_b, text) => text.length, fits: (_b, text) => text.length <= n })

  it('4182: the isnad is «عن أبي هريرة رضي الله عنه قال:», the narrative after it is the matn', () => {
    const end = isnadEnd(H4182)
    expect(H4182.slice(0, end)).toBe('عن أبي هريرة رضي الله عنه قال: ')
    expect(H4182.slice(end).startsWith('جاء رجل')).toBe(true)
  })
  it('4182: a card of 100 letters holds it, cut after the narrator’s words, the matn from the first card, joined back letter for letter', () => {
    // before: the first 133 letters (to the first «) could not be cut, and no card of under 139 letters held them
    const x = layoutSectionX(sec([hadith(H4182)], 'الحديث'), byLetters(100))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat()
    expect(pieces.map((p) => p.text).join('')).toBe(H4182)
    expect(pieces[0].text.length).toBeGreaterThan(isnadEnd(H4182))
    for (const p of pieces) expect(p.text.length).toBeLessThanOrEqual(100)
  })
  it('10108: «قال: قال رسول الله ﷺ :» goes on with the chain, so the isnad still ends at the matn’s «', () => {
    const end = isnadEnd(H10108)
    expect(H10108.slice(0, end).trim().endsWith('وسلم :')).toBe(true)
    expect(H10108[end]).toBe('«')
    // its three narrations go on cards of 120 letters, none cut before its first narration's matn
    const x = layoutSectionX(sec([hadith(H10108)], 'الحديث'), byLetters(120))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat()
    expect(pieces.map((p) => p.text).join('')).toBe(H10108)
    expect(pieces[0].text.length).toBeGreaterThan(end)
  })
  it('the chain still runs to the matn’s «: ARKAN at «وسلم:», «قالت:» before a quoted matn, «سمعت … يقول:»', () => {
    const arkan = 'عَنْ عَبْدِ اللهِ بنِ عُمَر رضي الله عنهما قال: قال رسولُ الله صلى الله عليه وسلم: «بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ».'
    expect(arkan.slice(0, isnadEnd(arkan)).trim().endsWith('وسلم:')).toBe(true)
    const said = 'عن عائشة رضي الله عنها قالت: «كان النبي صلى الله عليه وسلم يذكر الله على كل أحيانه».'
    expect(said.slice(0, isnadEnd(said)).trim().endsWith('قالت:')).toBe(true)
    expect(said[isnadEnd(said)]).toBe('«')
    const heard = 'عن النعمان بن بشير رضي الله عنهما قال: سمعت رسول الله صلى الله عليه وسلم يقول: «إن الحلال بين».'
    expect(heard.slice(0, isnadEnd(heard)).trim().endsWith('يقول:')).toBe(true)
  })
  it.skipIf(!fs.existsSync(HADITH))('every Arabic hadith of HadeethEnc: the isnad never past the matn’s «, and a few hundred narrative ones end before it', () => {
    let n = 0
    let shorter = 0
    for (const line of hadithLines('ar')) {
      if (!line.trim()) continue
      const h = JSON.parse(line) as { lang: string; hadeeth?: string }
      if (h.lang !== 'ar' || !h.hadeeth) continue
      n++
      const t = h.hadeeth
      const q = t.indexOf('«')
      const end = isnadEnd(t)
      if (q > 0 && q < 300) expect(end, t.slice(0, 80)).toBeLessThanOrEqual(q)
      if (q > 0 && q < 300 && end < q) shorter++
    }
    expect(n).toBeGreaterThan(1000)
    // the narrative hadiths: a few hundred of HadeethEnc's Arabic rows
    expect(shorter).toBeGreaterThan(300)
  })
})

// Add-on 0072-add134: HadeethEnc's English translation of 4560 quotes the Prophet's words in "…", 382 letters with no
// cut outside them, and left the hadith off «تذهيب» and «تشجير». A hadith's translation (Block speech) is cut inside its
// quoted speech then, as the hadith's own (add-on 0072-add112 §3); only when no card holds it otherwise.
describe('a hadith’s translation: its quoted speech cut only when no card holds it (add-on 0072-add134)', () => {
  // its English row in data/samples (HadeethEnc's text as stored)
  const EN = (
    fs
      .readFileSync(path.join(ROOT, 'data/samples/hadith.sample.jsonl'), 'utf8')
      .split('\n')
      .filter((l) => l.trim())
      .map((l) => JSON.parse(l) as { id: string; lang: string; hadeeth: string })
      .find((r) => r.id === '4560' && r.lang === 'en') as { hadeeth: string }
  ).hadeeth
  const tr = (speech: boolean): Block => ({ kind: 'quote', text: EN, lang: 'en', dir: 'ltr', source: 'HadeethEnc', label: 'Translation', speech })
  const byLetters = (n: number): Measure => ({ room: n, gap: 0, piece: (_b, text) => text.length, fits: (_b, text) => text.length <= n })
  it('a card of 300 letters (the speech is 382): the speech cut at its sentences, joined back letter for letter', () => {
    const x = layoutSectionX(sec([tr(true)], 'Hadith'), byLetters(300))
    expect(x.fits).toBe(true)
    const pieces = x.cards.flat()
    expect(pieces.map((p) => p.text).join('')).toBe(EN)
    expect(pieces.length).toBeGreaterThan(2)
    for (const p of pieces) expect(p.text.length).toBeLessThanOrEqual(300)
  })
  it('another quoted text is never cut inside its quotes: the section is left out', () => {
    expect(layoutSectionX(sec([tr(false)], 'Hadith'), byLetters(300)).fits).toBe(false)
  })
  it('a card that holds it as it is: the same cards with or without the mark', () => {
    for (const n of [700, 400]) expect(layoutSectionX(sec([tr(true)], 'Hadith'), byLetters(n)).cards.map((c) => c.map((p) => p.text))).toEqual(layoutSectionX(sec([tr(false)], 'Hadith'), byLetters(n)).cards.map((c) => c.map((p) => p.text)))
  })
})
