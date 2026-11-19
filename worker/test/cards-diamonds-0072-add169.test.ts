// Add-on 0072-add169 §١: the corner diamonds of every design, in the preview and the files alike (draw.ts
// cornerDiamonds, drawn over each card by drawPage). In the twenty designs × the four shapes × the three font sizes
// («عادي», «كبير», «أكبر»): four diamonds, one in each corner, inside the card by 4 px at the least; none reaches into
// the design's writing frame (draw.ts writingFrame) nor touches any line a card of the set writes (its ink as Chrome
// measures it, ./cards-face-metrics.json), on the cover, the text cards and the closing card. And the small card of
// «اختر تصميمك» (drawSwatch) carries the same four.
import { beforeAll, describe, expect, it } from 'vitest'
import { SHAPES, STYLES, type CardOpts, type Shape, type Style } from '../../web/src/v2/cards/model'
import { canvasOptions, deckOf, draw, drawn, load, model, type Box, type FakeCanvas } from './cards-harness'
import { kitOf } from '../../web/src/v2/cards/styles'

beforeAll(async () => {
  canvasOptions.faceMetrics = true
  await load()
})

type D = { x: number; y: number; half: number; color: string }
const boxOf = (d: D): Box => ({ x0: d.x - d.half, x1: d.x + d.half, y0: d.y - d.half, y1: d.y + d.half })
const meets = (a: Box, b: { x0: number; x1: number; y0?: number; y1?: number; top?: number; bottom?: number }) => {
  const by0 = b.y0 ?? b.top!
  const by1 = b.y1 ?? b.bottom!
  return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < by1 && a.y1 > by0
}

const SIZES: CardOpts['size'][] = ['normal', 'large', 'larger']

async function faults(style: Style, shape: Shape, size: CardOpts['size']): Promise<string[]> {
  const bad: string[] = []
  const { w: W, h: H } = model.SIZES[shape]
  const frames = draw.writingFrame(style, shape).rects
  for (const kind of ['name', 'ayah'] as const) {
    const deck = deckOf(kind, kind === 'name' ? 'ar' : 'en')
    const { cards } = await drawn(deck, shape, style, { size, urdu: 'naskh' })
    cards.forEach(({ page, recs }, k) => {
      const ds = draw.cornerDiamonds(style, shape, page.kind) as D[]
      const at = `${style} ${shape} ${size} ${kind} card ${k + 1} (${page.kind})`
      if (ds.length !== 4) bad.push(`${at}: ${ds.length} diamonds`)
      for (const d of ds) {
        const b = boxOf(d)
        if (b.x0 < 4 - 1e-6 || b.y0 < 4 - 1e-6 || b.x1 > W - 4 + 1e-6 || b.y1 > H - 4 + 1e-6) bad.push(`${at}: a diamond at (${d.x.toFixed(1)}, ${d.y.toFixed(1)}) nearer the edge than 4 px`)
        for (const f of frames) if (meets(b, f)) bad.push(`${at}: a diamond at (${d.x.toFixed(1)}, ${d.y.toFixed(1)}) in the writing frame ${JSON.stringify(f)}`)
        for (const r of recs) if (r.ink && meets(b, r.ink)) bad.push(`${at}: a diamond at (${d.x.toFixed(1)}, ${d.y.toFixed(1)}) on «${r.text.slice(0, 24)}»`)
      }
    })
  }
  return bad
}

describe('the corner diamonds (add-on 0072-add169 §١): every design × shape × font size', () => {
  for (const style of STYLES)
    it(`«${style}»: four diamonds inside the card, clear of the writing frame and of every line, at the four shapes and three sizes`, async () => {
      const bad: string[] = []
      for (const shape of SHAPES)
        for (const size of SIZES) {
          bad.push(...(await faults(style, shape, size)))
          await new Promise((ok) => setTimeout(ok, 0))
        }
      expect(bad).toEqual([])
    }, 300_000)

  it('the four in the corners, the same size, in the design’s own colour; the board’s size where the frame allows', () => {
    for (const style of model.STYLES)
      for (const shape of model.SHAPES) {
        const ds = draw.cornerDiamonds(style, shape) as D[]
        const { w: W, h: H } = model.SIZES[shape]
        expect(new Set(ds.map((d) => d.half.toFixed(6))).size).toBe(1)
        // the upper two in the design's colour, the lower two the same: in it, or in the light colour of a design whose
        // foot is dark (Look.diamondFoot: «الصحراء»'s dunes, add-on 0072-add196)
        const foot = kitOf(style).look?.diamondFoot
        expect(new Set(ds.slice(0, 2).map((d) => d.color)).size).toBe(1)
        expect(new Set(ds.slice(2).map((d) => d.color)).size).toBe(1)
        if (!foot) expect(ds[2].color).toBe(ds[0].color)
        else expect(ds[2].color).toBe(foot)
        expect(ds[0].x).toBeCloseTo(W - ds[1].x, 6)
        expect(ds[0].y).toBeCloseTo(H - ds[2].y, 6)
        expect(ds[0].half).toBeGreaterThan(0)
        expect(ds[0].half).toBeLessThanOrEqual((W * 9 * Math.SQRT1_2) / 214 + 1e-9)
      }
  })

  it('the small card of «اختر تصميمك» (drawSwatch): its design’s ground, its word, and its four diamonds', async () => {
    const deck = deckOf('name', 'ar')
    canvasOptions.grounds = true
    for (const style of ['manuscript', 'tadhhib', 'roshan'] as Style[]) {
      const c = (await draw.drawSwatch({ style, shape: 'post', deck, word: 'الحفيظ' }, 0.1)) as unknown as FakeCanvas
      expect(c.width).toBe(108)
      expect(c.recs.some((r) => r.text === 'الحفيظ')).toBe(true)
      const fills = c.ops.filter((o) => o.kind === 'fill' && String(o.paint) === draw.diamondColor(style, 'body'))
      expect(fills.length, style).toBeGreaterThanOrEqual(4)
    }
    canvasOptions.grounds = false
  })
})
