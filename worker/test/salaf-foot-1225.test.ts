// A saying drawn large in the art designs: «مسلم» and the card's number at its foot (web/src/v2/cards/draw.ts footPair)
// lie inside the picture's frame. They were measured on the heading's 'middle' baseline and drawn on the alphabetic one, so
// they stood 6 to 14 px too high, and «زليج»'s «مسلم» rose out of its row in the arch's foot
// (web/e2e/v2-0072-cards-illuminated.spec.ts, GitHub's run 51684670897). The units' other card checks draw the longest
// saying only, which never takes the large layout.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, expect, it } from 'vitest'
import { canvasOptions, draw, drawn, load, ROOT } from './cards-harness'
import { salafDeck } from '../../web/src/v2/cards/decks'
import { APP_NAME_ON_IMAGE } from '../../web/src/v2/reading/store-mark'

beforeAll(async () => {
  canvasOptions.faceMetrics = true
  await load()
})

it('the day’s first saying: the name and the number inside the frame, in every art design and shape', async () => {
  const cards = (JSON.parse(fs.readFileSync(path.join(ROOT, 'data/salaf-daily.json'), 'utf8')) as { cards: Parameters<typeof salafDeck>[0][] }).cards
  const deck = salafDeck(cards[0], 'ar', 'من أقوال السلف')
  const name = APP_NAME_ON_IMAGE.ar
  const out: string[] = []
  let n = 0
  for (const style of ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2'] as const)
    for (const shape of ['post', 'story', 'square'] as const) {
      const frames = draw.writingFrame(style, shape).rects
      const made = await drawn(deck, shape, style, undefined, { appName: name })
      for (const { page, recs, canvas } of made.cards) {
        // the large layout says so on its canvas
        if (page.kind !== 'body' || canvas.dataset.inkLines === undefined) continue
        for (const r of recs.filter((x) => x.text === name || /^[\d٠-٩]+ \/ [\d٠-٩]+$/.test(x.text))) {
          const b = r.ink!
          n++
          if (!frames.some((f) => b.x0 >= f.x0 - 1 && b.x1 <= f.x1 + 1 && b.y0 >= f.top - 1 && b.y1 <= f.bottom + 1)) out.push(`${style} ${shape}: «${r.text}» [${b.x0.toFixed()},${b.x1.toFixed()}]×[${b.y0.toFixed()},${b.y1.toFixed()}]`)
        }
      }
    }
  expect(out).toEqual([])
  expect(n).toBeGreaterThan(20) // the pair on every design's card, not a check of nothing
})
