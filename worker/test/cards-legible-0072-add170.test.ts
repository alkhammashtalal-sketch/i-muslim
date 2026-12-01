// Add-on 0072-add170: every text on every share card legible, and every name and number centred in its shape.
// The cards are drawn by draw.ts itself on the harness's canvas (./cards-harness.ts), with each face measured as Chrome
// measures it (./cards-face-metrics.json) and every shape painted kept, so each line is checked on the ground it really
// lies on; the short lines as the builder writes them in each language (CardsSheet.tsx). For each line written:
//   - its size at its role's least or larger (the body 45, the source lines 34, the labels, the number and «مسلم» 31 px
//     of the 1080 px card; a story's and a Snap's the same in their own 1080 × 1920), a decorative face with small
//     letters larger by their measured height (../../web/src/v2/cards/legible.ts faceUp), and the body in the ayah's Hafs
//     face or in Scheherazade New 400 by theirs too (decision 67: the ayah 64 px, those bodies 55; legible.ts bodyUp);
//   - its contrast on its ground, every point of its ink's box, the ground smoothed by 6% of its size as the e2e does
//     (r3's method): 4.5:1, or 3:1 for large text (WCAG 2), its halo the ground where it has one;
//   - its ink inside the design's writing frame (draw.ts writingFrame: in the seven drawn from the art, a text card's
//     window, the cover's shape grown (add-on 0072-add171), the cover's and closing card's own frame) and the card, and
//     on a story out of its app's bands;
//   - in the seven drawn from the art, the ayah the largest text on its card (r3);
// and for each name or number in a shape (canvas.dataset.wells, written by draw.ts wellText): its ink's centre within
// 2% of the shape's diameter from the shape's centre, across and down, and its ink 8% of the diameter inside the ring.
// The default run: the twenty designs × the six kinds of set (an ayah, a hadith, a name, a saying of the Salaf, a
// lesson, an answer of «اسأل»; each with its cover and its closing card) × the four shapes × ar, en and ur, at the
// default options. CARDS_FULL=1: also Urdu in Nastaliq, the sizes «كبير» and «أكبر», and a name of two words.
// CARDS_170_REPORT=<file>: every fault and the counts per design, as JSON (relay/w1/0072-review-queue/cards-1.3-fix170/).
import fs from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { CardOpts, Deck, Page, Shape, Style } from '../../web/src/v2/cards/model'
import { canvasOptions, deckOf, drawn, KINDS, L, load, model, draw, rolesOf, roleFor, squash, type Box, type FakeCanvas, type Kind, type Rec } from './cards-harness'

canvasOptions.faceMetrics = true
canvasOptions.grounds = true

const FULL = !!process.env.CARDS_FULL
const LANGS3 = ['ar', 'en', 'ur'] as const
type L3 = (typeof LANGS3)[number]
/** The kickers of the day's cards, as the screens write them. */
let KICK: { name: Record<string, string>; hadith: Record<string, string> } = { name: {}, hadith: {} }
/** The short lines the builder gives the cards in each language (CardsSheet.tsx): the corner, the app's name, the
 *  store's line, the hint under it, «الجزء ١ من ٣». */
const CHROME: Record<string, { corner: string; appName: string; storeLine: string; scanHint: string; storeUrl: string; partOf: string }> = {}

beforeAll(async () => {
  await load()
  const { NAME_CARD } = await import('../../web/src/v2/daily/names/strings-name-card')
  const { HOME } = await import('../../web/src/v2/home/strings')
  const { cardsStrings } = await import('../../web/src/v2/cards/strings')
  const { APP_NAME_ON_IMAGE } = await import('../../web/src/v2/reading/store-mark')
  // the closing card's lines as the builder gives them since add-on 0072-add180 §٣ 7 (./closing.ts: «حمّل «مسلم»», the
  // code to the site's /get)
  const { closingLines } = await import('../../web/src/v2/cards/closing')
  for (const l of LANGS3) {
    KICK.name[l] = (NAME_CARD as Record<string, { today: string }>)[l]?.today ?? NAME_CARD.ar.today
    KICK.hadith[l] = (HOME as Record<string, { hadithDayTitle: string }>)[l]?.hadithDayTitle ?? HOME.ar.hadithDayTitle
    const s = cardsStrings(l)
    const c = closingLines(l)
    CHROME[l] = { corner: s.of, appName: (APP_NAME_ON_IMAGE as Record<string, string>)[l] ?? APP_NAME_ON_IMAGE.ar, storeLine: c.storeLine, scanHint: c.scanHint, storeUrl: c.storeUrl, partOf: s.partOf }
  }
})

/** A set of a kind as its screen makes it on the day: «اسم الله لليوم» over «الوكيل» (Talal's card), «حديث اليوم». */
function deckFor(kind: Kind, lang: L3, name = 'الوكيل'): Deck {
  const d = deckOf(kind, lang)
  if (kind === 'name') return { ...d, title: `اسم الله ${name}`, shamsaName: name, kicker: KICK.name[lang] }
  if (kind === 'hadith') return { ...d, kicker: KICK.hadith[lang] }
  return d
}

type Fault = { design: Style; kind: string; card: string; check: 'size' | 'contrast' | 'frame' | 'band' | 'centre' | 'margin' | 'ayah'; at: string }
const faults: Fault[] = []
const counts: Record<string, { lines: number; cards: number; wells: number; unknownGround: number }> = {}

const inside = (b: Box, r: { x0: number; x1: number; top: number; bottom: number }, tol = 1) => b.x0 >= r.x0 - tol && b.x1 <= r.x1 + tol && b.y0 >= r.top - tol && b.y1 <= r.bottom + tol
const union = (bs: Box[]): Box => ({ x0: Math.min(...bs.map((b) => b.x0)), x1: Math.max(...bs.map((b) => b.x1)), y0: Math.min(...bs.map((b) => b.y0)), y1: Math.max(...bs.map((b) => b.y1)) })

/** The least contrast of a line on its ground: every point of a grid over its ink's box (the box's edges a sixth in from
 *  top and bottom, where a line's ink is thin), the ground smoothed by 6% of the size. null where the ground is a
 *  picture this harness does not paint. */
function contrastOf(r: Rec, c: FakeCanvas): number | null {
  const b = r.ink!
  const h = b.y1 - b.y0
  let least = Infinity
  for (let i = 0; i <= 12; i++)
    for (let j = 0; j <= 4; j++) {
      const x = b.x0 + ((b.x1 - b.x0) * i) / 12
      const y = b.y0 + h / 6 + ((h * 2) / 3) * (j / 4)
      const gr = r.halo ? L.parseColor(r.halo) : c.groundAt(x, y, Math.max(2, r.px * 0.06))
      if (!gr) return null
      least = Math.min(least, L.contrast(r.fill, gr as [number, number, number, number], r.alpha))
    }
  return least
}

type WellRec = { kind: 'circle' | 'diamond' | 'rect'; cx: number; cy: number; r: number; w?: number; h?: number; top?: number; bottom?: number; lines: string[]; fonts: string[]; role: string }

async function check(kind: Kind, lang: L3, style: Style, shape: Shape, opt: CardOpts, name?: string) {
  const deck = deckFor(kind, lang, name)
  const roles = rolesOf(deck)
  const { cards } = await drawn(deck, shape, style, opt, CHROME[lang])
  const H = model.SIZES[shape].h
  const band = L.SAFE[shape]
  const frames = draw.writingFrame(style, shape).rects
  const art = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2', 'kufic'].includes(style)
  // the designs drawn from the art: a text card inside its window (its body, crown and foot), the cover and the closing
  // card inside the art's own frame (as web/e2e/cards-ill-check.ts holds them)
  // (and a cover's block a round places in its own part of the art, add-on 0072-add185 §1, after them)
  const frameOf = (kind: Page['kind']) => (art && frames.length >= 6 ? (kind === 'body' ? frames.slice(0, 3) : frames.slice(3)) : frames)
  const n = (counts[style] ??= { lines: 0, cards: 0, wells: 0, unknownGround: 0 })
  cards.forEach(({ page, recs, canvas, wells }, k) => {
    n.cards++
    const card = `${kind}${name ? `(${name})` : ''} ${lang} ${shape} ${opt.size}/${opt.urdu} card ${k + 1} (${page.kind === 'body' ? page.section.id : page.kind})`
    const add = (check: Fault['check'], at: string) => faults.push({ design: style, kind: page.kind === 'body' ? kind : page.kind, card, check, at })
    for (const r of recs) {
      n.lines++
      const t = `«${squash(r.text).slice(0, 28)}»`
      // the size, by its role and its face
      const role = roleFor(r.text, roles, page.kind)
      // an ayah whose part between two waqf marks no card holds at 64 px: drawn as large as its card holds it, down to
      // the body's least (decision 73; the card says so)
      const least = canvas.dataset.ayahLow === 'true' && /Cards Hafs|'QCF /.test(r.font) ? L.minPx('body') : L.leastPx(role, r.font)
      if (r.px < least - 0.01) add('size', `${t} ${r.px}px < ${least} (${role}, ${r.font.replace(/,.*/, '')})`)
      // the frame and the card; a story's bands
      const b = r.ink!
      if (!frameOf(page.kind).some((f) => inside(b, f)) || b.x0 < 0 || b.x1 > model.SIZES[shape].w || b.y0 < 0 || b.y1 > H) add('frame', `${t} ink [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}] outside the writing frame`)
      if (model.isStory(shape) && (b.y0 < band.top - 0.5 || b.y1 > H - band.bottom + 0.5 || b.x0 < band.side - 0.5 || b.x1 > model.SIZES[shape].w - band.side + 0.5)) add('band', `${t} ink [${Math.round(b.x0)},${Math.round(b.x1)}]×[${Math.round(b.y0)},${Math.round(b.y1)}] in the app's band`)
      // the contrast on the ground it lies on (the art designs' covers and closing cards: their picture, measured on its
      // pixels by web/e2e/v2-0072-cards-158.spec.ts; «المخطوطة»'s name on the shamsa's picture: cards-legible-0072-add162)
      // (and «الليل»'s title in the shamsa's disc since add-on 0072-add193, as «المخطوطة»'s name and title there)
      const onPicture = (art && page.kind !== 'body') || ((style === 'manuscript' || style === 'night') && page.kind === 'cover' && r.fill === '#1e3a6b')
      if (onPicture) continue
      const c = contrastOf(r, canvas)
      if (c === null) {
        n.unknownGround++
        continue
      }
      const need = L.isLarge(r.px, !!r.bold) ? L.MIN_CONTRAST_LARGE : L.MIN_CONTRAST
      if (c < need - 1e-6) add('contrast', `${t} ${r.fill}@${r.alpha} ${c.toFixed(2)}:1 < ${need} (${r.px}px)`)
    }
    // the designs drawn from the art: the ayah the largest text on its card (r3; a decorative short line made larger by
    // its letters is never as large)
    const ayahPx = recs.filter((r) => /Cards Hafs|'QCF /.test(r.font)).map((r) => r.px)
    if (art && page.kind === 'body' && ayahPx.length) {
      const other = recs.filter((r) => !/Cards Hafs|'QCF /.test(r.font))
      const big = other.find((r) => r.px >= Math.min(...ayahPx))
      if (big) add('ayah', `«${squash(big.text).slice(0, 28)}» ${big.px}px, the ayah ${Math.min(...ayahPx)}px`)
    }
    // each name and number in its shape
    for (const w of (wells ? JSON.parse(wells) : []) as WellRec[]) {
      n.wells++
      const mine = w.lines.map((l, j) => recs.find((r) => r.text === l && r.font === w.fonts[j])).filter((r): r is Rec => !!r)
      if (mine.length !== w.lines.length) {
        add('centre', `«${w.lines.join(' ')}» (${w.role}): ${mine.length} of ${w.lines.length} lines written`)
        continue
      }
      const ink = union(mine.map((r) => r.ink!))
      const D = L.wellDiameter(w)
      const dx = (ink.x0 + ink.x1) / 2 - w.cx
      const dy = (ink.y0 + ink.y1) / 2 - w.cy
      if (Math.abs(dx) > L.CENTRE_TOLERANCE * D + 0.5 || Math.abs(dy) > L.CENTRE_TOLERANCE * D + 0.5)
        add('centre', `«${w.lines.join(' ')}» (${w.role}, ${w.kind} Ø${Math.round(D)}): ink centre off by ${dx.toFixed(1)}, ${dy.toFixed(1)} px > ${(L.CENTRE_TOLERANCE * D).toFixed(1)}`)
      if (!L.inWell(ink, w)) add('margin', `«${w.lines.join(' ')}» (${w.role}, ${w.kind} Ø${Math.round(D)}): ink [${Math.round(ink.x0)},${Math.round(ink.x1)}]×[${Math.round(ink.y0)},${Math.round(ink.y1)}] nearer its ring than ${L.WELL_MARGIN * 100}% of it`)
    }
  })
}

/** The forms each design is drawn in: kinds × shapes × languages × options (FULL: Urdu in Nastaliq, the larger sizes,
 *  a name of two words). */
function forms(): { kind: Kind; lang: L3; shape: Shape; opt: CardOpts; name?: string }[] {
  const out: { kind: Kind; lang: L3; shape: Shape; opt: CardOpts; name?: string }[] = []
  const opts: CardOpts[] = FULL ? [model.DEFAULT_OPTS, { size: 'large', urdu: 'naskh' }, { size: 'larger', urdu: 'naskh' }] : [model.DEFAULT_OPTS]
  for (const opt of opts)
    for (const kind of KINDS)
      for (const shape of model.SHAPES)
        for (const lang of LANGS3) {
          out.push({ kind, lang, shape, opt })
          if (FULL && lang === 'ur') out.push({ kind, lang, shape, opt: { ...opt, urdu: 'nastaliq' } })
          if (FULL && kind === 'name') out.push({ kind, lang, shape, opt, name: 'ذو الجلال والإكرام' })
        }
  return out
}

describe(`every card legible, every name and number centred (add-on 0072-add170)${FULL ? ', the full matrix' : ''}`, () => {
  it('the rules: the least sizes, a decorative face by its letters, the contrasts, the shapes', () => {
    expect([L.minPx('body'), L.minPx('source'), L.minPx('chrome')]).toEqual([45, 34, 31])
    // Katibeh and Bouazzi Maghribi have small letters; Noto Nastaliq Urdu does not; the naskh is the measure
    expect(L.faceUp('400 31px "Cards Salawat", "Cards Katibeh", serif')).toBeCloseTo(33.28 / 26.25, 3)
    expect(L.faceUp('400 31px "Cards Salawat", "Cards Bouazzi", serif')).toBeCloseTo(33.28 / 23.28, 3)
    expect(L.faceUp('700 31px "Cards Salawat", "Cards Nastaliq", serif')).toBe(1)
    expect(L.faceUp('400 31px "Cards Salawat", "Cards Naskh", serif')).toBe(1)
    expect(L.leastPx('chrome', '400 31px "Cards Salawat", "Cards Katibeh", serif')).toBe(40)
    // decision 67: the ayah's Hafs face (0.71 of the naskh) and Scheherazade New 400 as a body (0.82), held as the body
    expect(L.leastPx('body', '400 62px "Cards Hafs", "Amiri Arabic", "Amiri", serif')).toBe(64)
    expect(L.leastPx('body', '400 52px "Cards Salawat", "Cards Naskh Wide", serif')).toBe(55)
    expect(L.leastPx('source', '400 34px "Cards Salawat", "Cards Naskh Wide", serif')).toBe(34)
    expect(L.isLarge(67, false)).toBe(true)
    expect(L.isLarge(66, false)).toBe(false)
    expect(L.isLarge(52, true)).toBe(true)
    const disc = { kind: 'circle' as const, cx: 500, cy: 500, r: 100 }
    expect(L.inWell({ x0: 440, x1: 560, y0: 470, y1: 530 }, disc)).toBe(true)
    expect(L.inWell({ x0: 420, x1: 580, y0: 450, y1: 550 }, disc)).toBe(false)
  })
  for (const style of ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik2', 'iznik', 'kufic', 'roshan', 'ruqaa', 'night', 'mihrab', 'marble', 'desert', 'simple', 'dawn', 'oasis', 'nastaliq', 'andalus', 'madinah'] as Style[])
    it(`«${style}»: no text under its least size, under its contrast, out of its frame or in an app's band; every name and number centred in its shape`, async () => {
      const before = faults.length
      for (const f of forms()) {
        await check(f.kind, f.lang, style, f.shape, f.opt, f.name)
        await new Promise((ok) => setTimeout(ok, 0))
      }
      const mine = faults.slice(before)
      expect(counts[style].lines).toBeGreaterThan(300)
      expect(mine.slice(0, 30).map((f) => `${f.check} ${f.card}: ${f.at}`), `${mine.length} faults`).toEqual([])
    }, 900_000)
})

afterAll(() => {
  const out = process.env.CARDS_170_REPORT
  if (!out) return
  const by: Record<string, Record<string, number>> = {}
  for (const f of faults) {
    const d = (by[f.design] ??= {})
    d[f.check] = (d[f.check] ?? 0) + 1
    d[`kind:${f.kind}`] = (d[`kind:${f.kind}`] ?? 0) + 1
  }
  fs.writeFileSync(out, JSON.stringify({ full: FULL, counts, by, faults }, null, 1))
})

