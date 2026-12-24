// Add-on 0072-add163 §٤ الخطوط 7: «حجم الخط في البطاقات: كبير / أكبر» (the body 60 and 68 px), every design × kind ×
// shape × ar, en, ur (Nastaliq and naskh), bn, ru: the same checks as at «عادي» (cards-legible-0072-add162.test.ts),
// here in a file of their own so the matrix runs in two workers.
import { beforeAll, describe, expect, it } from 'vitest'
import type { CardOpts } from '../../web/src/v2/cards/model'
import { faultsOf, KINDS, LANGS, load, model } from './cards-harness'

beforeAll(load)

async function matrix(kind: (typeof KINDS)[number], size: CardOpts['size']) {
  const bad: string[] = []
  let lines = 0
  for (const lang of LANGS)
    for (const urdu of lang === 'ur' ? (['nastaliq', 'naskh'] as const) : (['nastaliq'] as const))
      for (const style of model.STYLES)
        for (const shape of model.SHAPES) {
          const r = await faultsOf(kind, lang, style, shape, { size, urdu })
          bad.push(...r.bad)
          lines += r.lines
          // a breath for vitest's worker between sets (a long run with none timed its reports out)
          await new Promise((ok) => setTimeout(ok, 0))
        }
  return { bad, lines }
}

for (const size of ['large', 'larger'] as const)
  describe(`every design × every kind × the four shapes × ar, en, ur, bn, ru, at «${size === 'large' ? 'كبير' : 'أكبر'}»`, () => {
    for (const kind of KINDS)
      it(`${kind}: no text under its least size, under 4.5:1, in an app's band, nearer than its face's line; the ayah in Hafs`, async () => {
        const { bad, lines } = await matrix(kind, size)
        expect(lines).toBeGreaterThan(2000)
        expect(bad.slice(0, 40), `${bad.length} faults`).toEqual([])
      }, 900_000)
  })
