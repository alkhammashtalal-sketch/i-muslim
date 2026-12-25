// The line over a dhikr's words («When you intend a matter, pray two rak‘ahs other than the obligatory, then say») is its
// section's heading (all-pages-1224 §3): drawn on one line it passed both edges of the card in 23 languages (the review of
// 24 December). For the longest lines of each of the 32 languages, in every design and shape, as draw.ts draws the set on
// the harness's canvas:
//   - the heading is written whole, its lines joined the heading exactly, on two lines wherever a size keeps it to two;
//   - no line of any card, the cover's title and small line among them, passes the design's writing frame or the card;
//   - the heading's last line is over the text, and on the head's own line it does not meet the card's number;
//   - a heading that one line holds is as it was: no second line, the text's room the same.
import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { ALL_LANGS as LANGS, PACK_LANGS } from '../../shared/langs'
import type { Lang } from '../../shared/api'
import type { Deck } from '../../web/src/v2/cards/model'
import { deckOf, draw, inkBoxOf, KINDS, LANGS as CHECKED, load, model, optsOf, squash, type FakeCanvas, type Rec } from './cards-harness'

vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined, removeItem: () => undefined })
const { registerPack } = await import('../../web/src/i18n/pack-core')
const { dhikrDeck } = await import('../../web/src/v2/cards/decks')
const { situationCard } = await import('../../web/src/v2/daily/mawaqif/share-dhikr')
const { situations, stepsOf } = await import('../../web/src/v2/daily/mawaqif/mawaqif-model')
const { cardsStrings } = await import('../../web/src/v2/cards/strings')
const { closingLines } = await import('../../web/src/v2/cards/closing')

beforeAll(async () => {
  for (const l of PACK_LANGS) registerPack(l, JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, `../../web/src/i18n/packs/${l}.json`), 'utf8')))
  await load()
})

/** The sets of a language's longest lines over a dhikr, as the page gives them. */
function longest(lang: Lang, n: number): Deck[] {
  const ctx = { lang, content: lang as string, say: null, beside: null, mark: '' }
  return situations()
    .flatMap((sit) => stepsOf(sit).map((step) => ({ sit, step })))
    .filter((x) => x.step.item.kind !== 'quran')
    .sort((a, b) => b.step.item.intro[lang].length - a.step.item.intro[lang].length)
    .map(({ sit, step }) => dhikrDeck(situationCard(sit, step, ctx), lang))
    .filter((d): d is Deck => !!d)
    .slice(0, n)
}
const letters = (t: string) => t.replace(/\s+/g, '')
/** A breath for vitest's worker between sets, as the long matrices take. */
const breath = () => new Promise((ok) => setTimeout(ok, 0))
const box = (r: Rec) => inkBoxOf(r.text, r.font, r.x, r.y, r.align, r.baseline)

const ART: string[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2', 'kufic']

describe('the headings, whole, in the 32 languages', () => {
  it('on one line where it holds it, as it was; else on two, more only where no size keeps it to two', async () => {
    let one = 0
    let two = 0
    for (const lang of LANGS)
      for (const d of [...longest(lang, 6), ...longest(lang, 60).slice(-4)]) {
        await breath()
        for (const style of model.STYLES)
          for (const shape of ['post', 'story'] as const) {
            const x = draw.headOf(d, d.sections[0].heading, shape, style)
            if (!x) continue
            const at = `${lang} ${style} ${shape} «${d.sections[0].heading}»`
            expect(Math.max(...x.widths), at).toBeLessThanOrEqual(x.room + 0.5)
            expect(squash(x.lines.join(' ')).replace(/ /g, ''), at).toBe(squash(d.sections[0].heading).replace(/ /g, ''))
            if (x.lines.length === 1) one++, expect(x.more, at).toBe(0)
            else {
              two++
              expect(x.more, at).toBeGreaterThan(0)
              if (x.lines.length > 2) expect(x.px, at).toBeLessThanOrEqual(34 * 1.45)
            }
          }
      }
    expect(one).toBeGreaterThan(two)
    expect(two).toBeGreaterThan(500)
  }, 300_000)

  it('the sets of the legibility checks (./cards-harness.ts), whose headings one line holds, are drawn as they were: at every design, shape and size', async () => {
    let n = 0
    // where the hadith is the real one (the Mac's data), «Encyclopedia of Translated Prophetic Hadiths» over it is longer than
    // its line in «simple»: whole on two lines, and never where one line holds it
    const longer = new Set<string>()
    for (const kind of KINDS)
      for (const lang of CHECKED) {
        const d = deckOf(kind, lang)
        await breath()
        for (const style of model.STYLES)
          for (const shape of model.SHAPES)
            for (const size of ['normal', 'large', 'larger'] as const)
              for (const h of [...d.sections.map((x) => x.heading), ...(style === 'simple' && d.kicker ? [d.kicker] : [])]) {
                const x = draw.headOf(d, h, shape, style, { size, urdu: 'naskh' })
                if (!x) continue
                n++
                const at = `${kind} ${lang} ${style} ${shape} ${size}`
                const whole = x.widths.reduce((a, b) => a + b, 0) + (x.lines.length - 1) * x.px * 0.25
                if (whole <= x.room + 0.5) expect([x.lines, x.more], at).toEqual([[h], 0])
                else {
                  longer.add(`${kind} ${style} ${h}`)
                  expect([x.lines.length, x.lines.join(' ')], at).toEqual([2, h])
                  expect(x.more, at).toBeGreaterThan(0)
                  expect(Math.max(...x.widths), at).toBeLessThanOrEqual(x.room + 0.5)
                }
              }
      }
    expect(n).toBeGreaterThan(8000)
    expect([...longer].filter((x) => !x.startsWith('hadith simple '))).toEqual([])
  }, 300_000)

  for (const style of ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik2', 'iznik', 'kufic', 'roshan', 'ruqaa', 'night', 'mihrab', 'marble', 'desert', 'simple', 'dawn', 'oasis', 'nastaliq', 'andalus', 'madinah'] as const)
    it(`«${style}»: no title or heading cut in any language, at the four shapes`, async () => {
      let heads = 0
      for (const lang of LANGS)
        for (const d of longest(lang, 1))
          for (const shape of model.SHAPES) {
            await breath()
            const s = cardsStrings(lang)
            // the cover, the section's first card, and the closing card where the design heads it with the set's line
            const pages = draw.layoutFor(d, shape, d.sections, style).filter((p) => p.kind === 'cover' || (p.kind === 'body' && p.head) || (p.kind === 'closing' && style === 'simple'))
            const cs = (await draw.drawCards({ ...optsOf(d, shape, style, pages), corner: s.of, partOf: s.partOf, appName: lang === 'ar' ? '«مسلم»' : 'Muslim', ...closingLines(lang) }, 1)) as unknown as FakeCanvas[]
            const cards = cs.map((c, i) => ({ page: pages[i], recs: c.recs.filter((r) => r.text.trim()) }))
            const { w } = model.SIZES[shape]
            const frames = draw.writingFrame(style, shape).rects
            const [x0, x1] = [Math.min(...frames.map((f) => f.x0)), Math.max(...frames.map((f) => f.x1))]
            const heading = letters(d.sections[0].heading)
            for (const { page, recs } of cards) {
              const at = `${lang} ${shape} ${page.kind}`
              for (const r of recs) {
                const b = box(r)
                expect(b.x0 >= Math.max(0, x0) - 1 && b.x1 <= Math.min(w, x1) + 1, `${at}: «${r.text}» [${Math.round(b.x0)}, ${Math.round(b.x1)}] past [${x0}, ${x1}]`).toBe(true)
              }
              if (page.kind !== 'body') continue
              const words = squash(page.pieces[0].text)
              const text = recs.filter((r) => words.includes(squash(r.text)) && squash(r.text).length > 3)
              // the heading's lines, in the order they are written: joined, its letters exactly
              const mine: Rec[] = []
              let got = ''
              for (const r of recs)
                if (got !== heading && heading.startsWith(got + letters(r.text))) {
                  got += letters(r.text)
                  mine.push(r)
                }
              expect(got, at).toBe(heading)
              heads++
              const foot = Math.max(...mine.map((r) => box(r).y1))
              if (text.length) expect(foot, `${at}: the heading over its text`).toBeLessThan(Math.min(...text.map((r) => box(r).y0)) + 6)
              // clear of the card's number on the same line
              const num = recs.filter((r) => !mine.includes(r) && Math.abs(r.y - mine[0].y) < 12)
              for (const n of num) {
                const [a, b] = [box(n), box(mine[0])]
                expect(a.x1 <= b.x0 || b.x1 <= a.x0, `${at}: the number «${n.text}» and the heading`).toBe(true)
              }
            }
          }
      // of its 128 sets; one a design's frame does not hold (the arches' and the panel's square) is left to a last resort
      // (model.ts drawnIn), as are the longest in the windows drawn from the art
      if (!ART.includes(style)) expect(heads).toBeGreaterThan(['manuscript', 'paper', 'geometry'].includes(style) ? 127 : 60)
    }, 300_000)
})
