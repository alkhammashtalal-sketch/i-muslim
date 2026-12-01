// Add-on 0072-add171: in the designs drawn from the art, a text card is the cover's own shape grown, never a panel laid
// over the painting (decision 58 cancels decision 18). For each of the six whose text cards had the panel, at the four
// shapes (../../web/src/v2/cards/templates.ts):
//   - the window is inside the card, and every text frame of the card (the body, the card's number, the app's name) lies
//     inside it at 6% of the card's width (65 px) from its edge on every side (§٣), and on a story between its app's bands;
//   - a body of a few lines at the least (what each window holds against the panel: decision 72);
//   - the cartouche of «تذهيب» and «ورق الذهب»: its side lobes where the cover has them (the post), its edge the traced
//     outline moved, never scaled; «زليج»'s arch and «إزنيق»'s frame: their lobes as large as the cover's;
//   - no panel left in the code; «كوفي»'s text cards its cover's page (§٢: reviewed only).
// And decision 67: the ayah's Hafs face and Scheherazade New 400 as a body face held by their letters' height, as the
// decorative faces of add-on 0072-add170: the ayah at 64 px at the least, those bodies at 55.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { draw, I, L, load, model, ROOT, T } from './cards-harness'

const ART = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2'] as const

beforeAll(load)

const rectOf = (s: { cx: number; y0: number; y1: number; w: number }) => ({ x0: s.cx - s.w / 2, x1: s.cx + s.w / 2, top: s.y0, bottom: s.y1 })

describe('the text cards of the designs drawn from the art: the cover grown (add-on 0072-add171)', () => {
  for (const style of ART)
    for (const shape of ['post', 'story', 'snap', 'square'] as const)
      it(`«${style}» ${shape}: every text frame inside the window, 44 px from its edge (4%, add-on 0072-add259 §1.1); a body of a few lines`, () => {
        const { w: W, h: H } = model.SIZES[shape]
        const t = T.textShape(style, shape, W, H)!
        expect(t).toBeTruthy()
        expect(T.TEXT_MARGIN).toBe(44)
        // the window on the card
        for (const [x, y] of t.window) {
          expect(x).toBeGreaterThanOrEqual(-1)
          expect(y).toBeGreaterThanOrEqual(-1)
          if (style !== 'goldleaf') expect(x).toBeLessThanOrEqual(W + 1)
          expect(y).toBeLessThanOrEqual(H + 1)
        }
        // each text frame clear of the edge by the margin (the frames are what draw.ts writes in; its own checks hold
        // the ink inside them: cards-legible-0072-add170)
        for (const r of [t.body, rectOf(t.crown), rectOf(t.foot)].filter((r, i) => i === 0 || !(style === 'mamluk' || style === 'zellige') || model.isStory(shape))) {
          expect(T.clearance(t.window, r), `${JSON.stringify(r)}`).toBeGreaterThanOrEqual(T.TEXT_MARGIN)
        }
        // a story's texts between its app's bands
        if (model.isStory(shape)) {
          const band = L.SAFE[shape]
          for (const r of [t.body, rectOf(t.crown), rectOf(t.foot)]) {
            expect(r.top).toBeGreaterThanOrEqual(band.top)
            expect(r.bottom).toBeLessThanOrEqual(H - band.bottom)
          }
        }
        // a body of a few lines at the least (decision 72 has what each window holds: less than the panel, and in
        // «إزنيق»'s square, whose arched corners leave its corner tulips whole, less than its cover's oval)
        expect(t.body.x1 - t.body.x0).toBeGreaterThanOrEqual(400)
        expect(t.body.bottom - t.body.top).toBeGreaterThanOrEqual(220)
        // the writing frame draw.ts checks every text against: the window's frames for a text card, the cover's own
        const frames = draw.writingFrame(style, shape).rects
        // and, for a cover a round places in its own part of the art, that place (add-on 0072-add185 §1: «ورق الذهب»'s
        // gold; add-on 0072-add186 §1: «تشجير»'s shamsa from its crown to its foot; add-on 0072-add188 §1: «زليج»'s
        // opening and its band's middle), after the six; and «زليج»'s slots' row, where its foot's pair is drawn (cards255
        // b34843ec9, taken by decision 382): one more there
        expect(frames.length).toBeGreaterThanOrEqual(6)
        expect(frames.length).toBeLessThanOrEqual(style === 'zellige' ? 9 : 8)
        expect(frames[0]).toEqual(t.body)
      })

  it('the cartouche of «تذهيب» on the post: 240 rows let into its straight runs as on a story, its side lobes moved whole, its edge never scaled (add-on 0072-add259 §2.1)', () => {
    const t = T.textShape('tadhhib', 'post', 1080, 1440)!
    // the crop drawn at 1.2 from row 342 (the cover's 222, and 120 more: each frieze 120 rows less): the left lobe's tip
    // (crop 7, 817) at its own x, lower than the crop's row by the rows let in over it, the same tip whole
    const tip = t.window.find(([x, y]) => Math.abs(x - 7 * 1.2) < 0.01 && y > (817 - 342) * 1.2 + 1)
    expect(tip).toBeTruthy()
    // the crest's tip (crop 455.5, 597.5) risen whole: the same x, above where the crop has it
    const crest = t.window.find(([x]) => Math.abs(x - 455.5 * 1.2) < 0.01)!
    expect(crest[1]).toBeLessThan((597.5 - 342) * 1.2)
    // every segment of the edge either the traced outline's (moved) or a straight upright run: no point scaled
    const runs = t.window.filter((p, i) => {
      const q = t.window[(i + 1) % t.window.length]
      return Math.abs(p[0] - q[0]) < 1e-9 && Math.abs(p[1] - q[1]) > 40
    })
    expect(runs.length).toBe(4)
  })

  it('«كوفي»: its text cards its cover\'s page (reviewed only); no panel left anywhere', () => {
    expect(T.textShape('kufic', 'post', 1080, 1440)).toBeNull()
    const ill = I as unknown as Record<string, unknown>
    for (const k of ['PANELS', 'drawPanel', 'panelRect', 'panelShape']) expect(ill[k]).toBeUndefined()
    expect((draw as unknown as Record<string, unknown>).panelShape).toBeUndefined()
  })
})

// Decision 75 (the independent review of add-on 0072-add171): what is fixed before the merge and can be read off the
// geometry and the lines. The lapis let into a story and the window's gold are quilted from the painting at its own
// pixels (../../web/src/v2/cards/quilt.ts): their look is checked on the pixels by the e2e and the review's crops.
describe('decision 75: the review\'s fixes', () => {
  it('«تشجير»: the post\'s window comes down to the floral band, the pendant left out (add-on 0072-add259 §2.2; it ended over the pendant, decision 75 §4); the snap\'s hides it whole; the tips as near the border as the side lobes', () => {
    const top = { post: 360, story: 0, snap: 0, square: 324 } as const
    // the window's band: 28 px of gold and the lobes' 10 round the leaf's edge
    const band = 38
    for (const shape of ['post', 'story', 'snap', 'square'] as const) {
      const { w: W, h: H } = model.SIZES[shape]
      const t = T.textShape('tashjir', shape, W, H)!
      const ys = t.window.map((p) => p[1])
      const bottom = Math.max(...ys) + band
      const pendant = 1516 - top[shape]
      const foot = 1776 - top[shape]
      // clear of it by 16 px, or past its foot (the window over it whole), or the pendant off the card; the post's
      // window down to the floral band (its band's foot 74 px from the card's foot, as its top tip's from the top)
      if (shape === 'post') expect(bottom).toBe(H - 74)
      else expect(bottom <= pendant - 16 || bottom - band >= foot || pendant >= H, `${shape}: the band's foot ${bottom}, the pendant ${pendant}`).toBe(true)
      // the top tip's band 74 px from the card's top, as the side lobes' from its sides
      expect(Math.min(...ys) - band).toBe(74)
    }
  })

  it('a source line never ends on its «✦», and a version never starts a line', () => {
    // a canvas whose every letter is 10 px wide
    const ctx = { font: '10px test', direction: 'rtl', measureText: (t: string) => ({ width: [...t].length * 10 }) } as unknown as CanvasRenderingContext2D
    const src = 'موسوعة الأحاديث النبوية المترجمة ✦ الإصدار 1.7.0'
    for (let w = 120; w <= 520; w += 10) {
      const lines = draw.wrapText(ctx, src, w)
      expect(lines.join(' ')).toBe(src)
      for (const l of lines) {
        expect(l.endsWith('✦'), `${w}: ${JSON.stringify(lines)}`).toBe(false)
        expect(/^1\.7\.0/.test(l), `${w}: ${JSON.stringify(lines)}`).toBe(false)
      }
    }
    // where the whole line fits, as it was
    expect(draw.wrapText(ctx, src, 1000)).toEqual([src])
    expect(draw.wrapText(ctx, src, 340)).toEqual(['موسوعة الأحاديث النبوية المترجمة', '✦ الإصدار 1.7.0'])
  })

  it('the closing card\'s store line: the store\'s name never parts, whatever the width (the second review: «App ✦ «مسلم»» over «Store»; the Play Store by its name, add-on 0072-add179 §3)', async () => {
    const ctx = { font: '10px test', direction: 'rtl', measureText: (t: string) => ({ width: [...t].length * 10 }) } as unknown as CanvasRenderingContext2D
    // the later languages' names from their packs, as the app reads them once the language is chosen
    const { registerPack } = await import('../../web/src/i18n/pack-core')
    for (const l of ['vi', 'ru']) registerPack(l, JSON.parse(fs.readFileSync(path.join(ROOT, `web/src/i18n/packs/${l}.json`), 'utf8')))
    let wrapped = 0
    const names = ['App Store', 'Play Store', 'بلاي ستور', 'پلے اسٹور', 'Gedung Play', 'Cửa hàng Play', 'Play Маркет']
    for (const line of ['«مسلم» ✦ App Store', 'Muslim · App Store', '«مسلم» ✦ بلاي ستور', 'Muslim · Play Store', 'مسلم · پلے اسٹور', 'Muslim · Gedung Play', 'Muslim · Cửa hàng Play', '«Муслим» · Play Маркет'])
      for (let w = 40; w <= 220; w += 10) {
        const lines = draw.wrapText(ctx, line, w)
        expect(lines.join(' ')).toBe(line)
        if (lines.length > 1) wrapped++
        const name = names.find((n) => line.endsWith(n))!
        expect(lines.some((l) => l.endsWith(name)), `${w}: ${JSON.stringify(lines)}`).toBe(true)
        for (const l of lines) expect(l.endsWith('✦') || l.endsWith('·'), `${w}: ${JSON.stringify(lines)}`).toBe(false)
      }
    expect(wrapped).toBeGreaterThan(10)
  })
  it('decision 72: the swatch\'s «لا يسع هذه المجموعة» in the 32 languages (the ten beside the cards\' other words, the 22 in their packs)', async () => {
    const { CARDS } = await import('../../web/src/v2/cards/strings')
    expect(CARDS.ar.styleNoFit).toBe('لا يسع هذه المجموعة')
    for (const l of ['ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi'] as const) expect(CARDS[l].styleNoFit.trim(), l).not.toBe('')
    const dir = path.join(ROOT, 'web/src/i18n/packs')
    const packs = fs.readdirSync(dir).filter((f) => f.endsWith('.json'))
    expect(packs.length).toBe(22)
    for (const f of packs) {
      const t = (JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Record<string, Record<string, string>>)['web/src/v2/cards/strings.ts#CARDS']
      expect(t.styleNoFit?.trim(), f).toBeTruthy()
      expect(t.styleNoFit, f).not.toBe(CARDS.en.styleNoFit)
    }
  })
})

describe('decision 67: the ayah\'s Hafs face and Scheherazade as a body held by their letters', () => {
  it('the ayah 64 px at the least, Scheherazade New 400 as a body 55, its 700 and the short lines as they were', () => {
    expect(L.leastPx('body', '400 10px "Cards Hafs", "Amiri Arabic", "Amiri", serif')).toBe(64)
    expect(L.leastPx('body', "400 10px 'QCF_P001'")).toBe(64)
    expect(L.leastPx('body', '400 10px "Cards Salawat", "Cards Naskh Wide", serif')).toBe(55)
    expect(L.leastPx('body', '700 10px "Cards Salawat", "Cards Naskh Wide", serif')).toBe(45)
    expect(L.leastPx('source', '400 10px "Cards Salawat", "Cards Naskh Wide", serif')).toBe(34)
    expect(L.leastPx('body', '400 10px "Cards Salawat", "Cards Naskh", serif')).toBe(45)
    expect(draw.AYAH_LEAST).toBe(64)
  })
})
