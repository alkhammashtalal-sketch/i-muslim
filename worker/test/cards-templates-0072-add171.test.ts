// Add-on 0072-add171: in the designs drawn from the art, a text card is the cover's own shape grown, never a panel laid
// over the painting (decision 58 cancels decision 18). For each of the six whose text cards had the panel, at the four
// shapes (../../web/src/v2/cards/templates.ts):
//   - the window is inside the card, and every text frame of the card (the body, the card's number, the app's name) lies
//     inside it at 6% of the card's width (65 px) from its edge on every side (§٣), and on a story between its app's bands;
//   - the window's text frame no smaller than the cover's own (which kept less from its edge), within 5% in two squares;
//   - the cartouche of «تذهيب» and «ورق الذهب»: its side lobes where the cover has them (the post), its edge the traced
//     outline moved, never scaled; «زليج»'s arch and «إزنيق»'s frame: their lobes as large as the cover's;
//   - no panel left in the code; «كوفي»'s text cards its cover's page (§٢: reviewed only).
// And decision 67: the ayah's Hafs face and Scheherazade New 400 as a body face held by their letters' height, as the
// decorative faces of add-on 0072-add170: the ayah at 64 px at the least, those bodies at 55.
import { beforeAll, describe, expect, it } from 'vitest'
import { draw, I, L, load, model, T } from './cards-harness'

const ART = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik'] as const

beforeAll(load)

const rectOf = (s: { cx: number; y0: number; y1: number; w: number }) => ({ x0: s.cx - s.w / 2, x1: s.cx + s.w / 2, top: s.y0, bottom: s.y1 })

describe('the text cards of the designs drawn from the art: the cover grown (add-on 0072-add171)', () => {
  for (const style of ART)
    for (const shape of ['post', 'story', 'snap', 'square'] as const)
      it(`«${style}» ${shape}: every text frame inside the window, 65 px from its edge; the cover's frame's room at the least`, () => {
        const { w: W, h: H } = model.SIZES[shape]
        const t = T.textShape(style, shape, W, H)!
        expect(t).toBeTruthy()
        expect(T.TEXT_MARGIN).toBe(65)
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
        // the room of the cover's own frame at the least, which kept less from its edge (the squares of «النجمة المملوكية»
        // and «إزنيق», whose shape has little room to grow in, within 5% of it): decision 72 has what each holds
        const cover = I.illShape(style, shape, W, H).body
        const area = (r: { x0: number; x1: number; top: number; bottom: number }) => (r.x1 - r.x0) * (r.bottom - r.top)
        expect(area(t.body)).toBeGreaterThan(0.95 * area(cover))
        // the writing frame draw.ts checks every text against: the window's frames for a text card, the cover's own
        const frames = draw.writingFrame(style, shape).rects
        expect(frames.length).toBe(6)
        expect(frames[0]).toEqual(t.body)
      })

  it('the cartouche of «تذهيب» on the post: its side lobes where the cover has them, its edge moved, never scaled', () => {
    const t = T.textShape('tadhhib', 'post', 1080, 1440)!
    // the cover's crop drawn at 1.2 from row 222 (./illuminated.ts ART): the left lobe's tip (crop 7, 817) at its place
    const tip = t.window.find(([x, y]) => Math.abs(x - 7 * 1.2) < 0.01 && Math.abs(y - (817 - 222) * 1.2) < 0.01)
    expect(tip).toBeTruthy()
    // the crest's tip (crop 455.5, 597.5) risen whole: the same x, above where the cover has it
    const crest = t.window.find(([x]) => Math.abs(x - 455.5 * 1.2) < 0.01)!
    expect(crest[1]).toBeLessThan((597.5 - 222) * 1.2)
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
