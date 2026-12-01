// Add-on 0072-add114, in 1.1.1 (24) by add-on 0072-add116: in «المخطوطة» «الورق» «الهندسة» (web/src/v2/cards/draw.ts
// measureFor sets splitAyah), an ayah longer than a card holds at its size is cut after a waqf mark (ۗ ۘ ۚ, then ۖ),
// never inside a word, never at ۙ or ۛ; every part joined is the ayah letter for letter. Without splitAyah (the
// measure of web/src/v2/cards/model.ts alone) an ayah stays one unit (worker/test/cards-0072.test.ts).
// The real faces, the marks and the gaps are measured by Playwright (web/e2e/v2-0072-cards-ayah-face.spec.ts); here the
// layout with a measure by the letter, as in cards-styles-0072 (88bdbb5b, worker/test/cards-illuminated-0072.test.ts).
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { layoutSectionX, MIN_SCALE, spansOf, STYLES, type Block, type Measure, type Section } from '../../web/src/v2/cards/model'

const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
// Source (أ)'s text of al-Baqara 255 and 2, as D1 has them.
const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'
const BAQARA_2 = 'ذَٰلِكَ الْكِتَابُ لَا رَيْبَ ۛ فِيهِ ۛ هُدًى لِّلْمُتَّقِينَ'
const ayah = (text: string): Block => ({ kind: 'ayah', text, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني' })
const sec = (blocks: Block[], heading = 'الآية'): Section => ({ id: 's', label: heading, heading, blocks })

/** The three designs on the post (./draw.ts spec: the text box, the heading in «المخطوطة»'s flow, the ayah's size and
 *  leading), the ayah cut after its waqf marks. */
function classicMeasure(style: 'manuscript' | 'paper' | 'geometry', splitAyah = true): Measure {
  const z = { manuscript: { width: 820, room: 960 - 81.6, big: 66, lh: 1.7 }, paper: { width: 860, room: 1020, big: 72, lh: 1.65 }, geometry: { width: 800, room: 1040, big: 70, lh: 1.6 } }[style]
  const at = (text: string, s: number) => text.split('\n').reduce((n, p) => n + Math.max(1, Math.ceil((p.length * z.big * 0.19 * s) / z.width)), 0) * z.big * z.lh * s + 120 * s
  return {
    room: z.room,
    gap: 60,
    splitAyah,
    piece: (_block, text) => at(text, 1),
    fits: (_block, text) => {
      for (let s = 1; s >= MIN_SCALE - 1e-9; s -= 0.02) if (at(text, s) <= z.room) return true
      return false
    },
  }
}

/** Where a cut may fall in an ayah: right after a waqf mark of ۗ ۘ ۚ ۖ and the space after it. */
const cutOk = (text: string, at: number) => text[at - 1] === ' ' && /[ۖۗۘۚ]/.test(text[at - 2]) && text[at] !== ' '

describe('an ayah longer than a card in the three designs: cut after a waqf mark only (add-on 0072-add114)', () => {
  // 1.1.2 (add-on 0072-add134 §1): the three of 1.1 first, then the seven of cards-styles-0072, no other; the seven's
  // cut is tested in worker/test/cards-illuminated-0072.test.ts.
  it('the three designs of 1.1, then the seven of 1.1.2, no other', () => {
    expect(STYLES.slice(0, 11)).toEqual(['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik2', 'iznik', 'kufic'])
    // and the ten of add-on 0072-add162 §٤ after them (add-on 0072-add163 §٤): twenty
    expect(STYLES.slice(11)).toEqual(['roshan', 'ruqaa', 'night', 'mihrab', 'marble', 'desert', 'simple', 'dawn', 'oasis', 'nastaliq', 'andalus', 'madinah'])
  })
  it('an ayah a card holds stays whole; without splitAyah a long one stays whole too', () => {
    expect(spansOf(ayah(BAQARA_2), () => true, true)).toEqual([[0, BAQARA_2.length]])
    expect(spansOf(ayah(KURSI), () => false, false)).toEqual([[0, KURSI.length]])
  })
  it('never at ۙ nor ۛ, never inside a word: al-Baqara 2 (ۛ … ۛ) is never cut', () => {
    expect(spansOf(ayah(BAQARA_2), () => false, true)).toEqual([[0, BAQARA_2.length]])
  })
  it('Ayat al-Kursi on a small card: its parts end at a waqf mark and join back to it', () => {
    // a card that cannot hold it even drawn smaller (add-on 0072-add172 §٤: one that can has it whole)
    const m = classicMeasure('paper')
    expect(layoutSectionX(sec([ayah(KURSI)]), m).cards.flat().map((p) => p.text)).toEqual([KURSI])
    const x = layoutSectionX(sec([ayah(KURSI)]), { ...m, room: m.room * 0.5, fits: () => false })
    const pieces = x.cards.flat()
    expect(pieces.length).toBeGreaterThan(1)
    expect(pieces.map((p) => p.text).join('')).toBe(KURSI)
    let at = 0
    for (const p of pieces.slice(0, -1)) {
      at += p.text.length
      expect(cutOk(KURSI, at)).toBe(true)
    }
    expect(pieces.map((p) => [p.part, p.parts])).toEqual(pieces.map((_, k) => [k + 1, pieces.length]))
    expect(pieces.at(-1)!.last).toBe(true)
    expect(pieces.slice(0, -1).every((p) => !p.last)).toBe(true)
  })
  it.skipIf(!fs.existsSync(QURAN))('every one of the 6,236 ayat in the three designs: whole, or cut only after a waqf mark, joined back letter for letter', () => {
    const tally = { whole: 0, cut: 0, out: 0 }
    for (const line of fs.readFileSync(QURAN, 'utf8').split('\n')) {
      if (!line.trim()) continue
      const t = (JSON.parse(line) as { text: string }).text
      for (const style of ['manuscript', 'paper', 'geometry'] as const) {
        const x = layoutSectionX(sec([ayah(t)]), classicMeasure(style))
        const pieces = x.cards.flat()
        expect(pieces.map((p) => p.text).join('')).toBe(t)
        let at = 0
        for (const p of pieces.slice(0, -1)) {
          at += p.text.length
          expect(cutOk(t, at), t.slice(at - 12, at + 4)).toBe(true)
        }
        if (style === 'manuscript') tally[!x.fits ? 'out' : pieces.length > 1 ? 'cut' : 'whole']++
      }
    }
    expect(tally.whole + tally.cut + tally.out).toBe(6236)
    // al-Baqara 282, the longest, is cut too: no ayah is left out of the cards.
    expect(tally.out).toBe(0)
  })
})
