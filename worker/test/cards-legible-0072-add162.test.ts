// Add-ons 0072-add162 §1–§2 and 0072-add163 §٤: every card legible, in every design, and no limit to the cards.
//   - every text of every card, in each of the twenty designs (STYLES), every kind of set (an ayah, a long hadith, a
//     name, a saying of the Salaf, a lesson, an answer of «اسأل», with their covers and closing cards), at the four
//     shapes (the post, «قصة إنستغرام», «سناب», the square) and in ar, en, ur (in Nastaliq, and in naskh), bn and ru, is
//     drawn at its role's least size or larger: the body 16 pt, the source lines 12 pt, the number, the headings and
//     the app's name 11 pt, on a 390-pt screen (45, 34 and 31 px of the 1080 px card, web/src/v2/cards/legible.ts);
//     at the font size «عادي» here, «كبير» and «أكبر» in cards-legible-sizes-0072-add163.test.ts;
//   - every text 4.5:1 at the least on every ground it can lie on (the art designs' covers and closing cards, on the
//     art's own pixels, measured by web/e2e/v2-0072-cards-158.spec.ts, r3's method);
//   - on a story no text in its app's bands (Instagram: 250 / 340 px and 6% at the sides, add-on 0072-add258; Snapchat: 150 / 330 px; legible.ts SAFE);
//   - no two lines of one face nearer than its least line height (./styles/kit.ts Face.lh), and every ayah in the
//     King Fahd Complex's Hafs face;
//   - a choice of 45 cards is made as 3 posts, each its cover and closing card, nothing dropped; no section is left out
//     by default; the last-resort cut between words never inside a quotation (add-on 0072-add163 §٤ fix 7).
// The cards are drawn by draw.ts itself on a canvas that records what it writes (./cards-harness.ts).
import fs from 'node:fs'
import path from 'node:path'
import zlib from 'node:zlib'
import { beforeAll, describe, expect, it } from 'vitest'
import type { CardOpts, Deck, Style, Tone } from '../../web/src/v2/cards/model'
import { deckBase, deckOf, drawn, explain, faultsOf, K, KINDS, L, LANGS, load, model, draw, ROOT } from './cards-harness'

beforeAll(load)

describe('the least sizes (add-on 0072-add162 §1)', () => {
  it('16, 12 and 11 points on a 390-pt screen: 45, 34 and 31 px of the 1080 px card; the scale floor never under them, in every design, shape and size', () => {
    expect([L.minPx('body'), L.minPx('source'), L.minPx('chrome')]).toEqual([45, 34, 31])
    for (const r of ['body', 'source', 'chrome'] as const) expect((L.minPx(r) * 390) / 1080).toBeGreaterThanOrEqual(L.MIN_PT[r])
    expect(L.floorPx('source', 17)).toBe(34)
    expect(model.STYLES.length).toBe(23) // «السدو» out, «الروشان», «الأندلس», «المسجد النبوي» in (add-ons 0072-add202 to 0072-add204), the whole Iznik frame in (Talal, 1 December 10:28)
    for (const st of model.STYLES)
      for (const sh of model.SHAPES)
        for (const size of ['normal', 'large', 'larger'] as const) {
          const d = draw.spec(st, sh, { size, urdu: 'nastaliq' })
          const floor = draw.scaleFloor(d)
          for (const base of [d.big, d.bigQuote, d.txt, d.explain]) expect(L.floorPx('body', base * floor), `${st} ${sh} ${size}`).toBeGreaterThanOrEqual(45)
        }
  })
  it('«حجم الخط في البطاقات»: the body 52, 60 and 68 px, every other text in proportion', () => {
    expect(model.BODY_PX).toEqual({ normal: 52, large: 60, larger: 68 })
    for (const st of model.STYLES) {
      const [a, b, c] = (['normal', 'large', 'larger'] as const).map((size) => draw.spec(st, 'post', { size, urdu: 'nastaliq' }))
      expect(b.txt / a.txt, st).toBeCloseTo(60 / 52, 5)
      expect(c.bigQuote / a.bigQuote, st).toBeCloseTo(68 / 52, 5)
    }
  })
})

/** Every design × kind × shape × language at a size (and Urdu in naskh too). */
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

describe('every design × every kind × the four shapes × ar, en, ur, bn, ru, at «عادي» (add-ons 0072-add162 §1, 0072-add163 §٤)', () => {
  for (const kind of KINDS)
    it(`${kind}: no text under its least size, under 4.5:1, in an app's band, nearer than its face's line; the ayah in Hafs`, async () => {
      const { bad, lines } = await matrix(kind, 'normal')
      expect(lines).toBeGreaterThan(2000)
      expect(bad.slice(0, 40), `${bad.length} faults`).toEqual([])
    }, 900_000)
})

describe('nothing left out (add-ons 0072-add162 §2, 0072-add163 §٤)', () => {
  it('every set at every shape in the five languages is held by «المخطوطة», «الورق» or «الهندسة» (the last resort: never left out); every design holds nine in ten of them at the least, where the seven drawn from the art held 6 of 54 before their larger frames (the six of add-on 0072-add171 what their windows hold, decision 72)', async () => {
    const left: string[] = []
    const count: Record<string, number> = {}
    const why: string[] = []
    let sets = 0
    for (const kind of KINDS)
      for (const lang of LANGS) {
        const deck = deckOf(kind, lang)
        await new Promise((ok) => setTimeout(ok, 0))
        for (const shape of model.SHAPES) {
          sets++
          const held = (style: Style) => !model.unfitIn(deck.sections, draw.measureFor(deck, shape, style)).length
          if (!['manuscript', 'paper', 'geometry'].some((st) => held(st as Style))) left.push(`${kind} ${lang} ${shape}`)
          for (const style of model.STYLES) {
            if (held(style)) continue
            count[style] = (count[style] ?? 0) + 1
            const m = draw.measureFor(deck, shape, style)
            const unfit = model.unfitIn(deck.sections, m)
            why.push(`${kind} ${lang} ${style} ${shape}: ${deck.sections.filter((x) => unfit.includes(x.id)).flatMap((x) => x.blocks.map((bl) => `${bl.kind}:${bl.text.length} room ${Math.round(m.room)} whole ${Math.round(m.piece(bl, bl.text, true, x))}`)).join(' | ')}`)
          }
        }
      }
    // the measure of the review (relay/w1/0072-review-queue/cards-1.3-built/README.md): sets each design cannot hold
    console.log(`sets a design cannot hold (of ${sets}):`, JSON.stringify(count))
    if (left.length) console.log(why.join('\n'))
    expect(sets).toBe(120)
    expect(left).toEqual([])
    // the six whose text cards are their cover's shape grown (add-on 0072-add171, decision 72): each holds what its window
    // holds at 44 px from its edge (65 before add-on 0072-add259), a set it does not drawn in «المخطوطة» with the builder's line; their counts as decision
    // 72 records them, so that no change holds fewer (the long takhrij of 10108 in every shape, and the squares); «تشجير»
    // 29 (was 30): decision 75 §4 gave it room (its window's tips as near the border as its side lobes, its post's foot
    // over the pendant), and decision 81 takes three back, where its cards could end well only with the isnad alone
    // (10108's story in three languages: «…وسلم: «إِذَا» before; the set drawn in «المخطوطة», decision 72)
    // Add-on 0072-add172 §٤ (decision 83) raises them, as it orders: a matn one card holds (Ayat al-Kursi, 10108's matn,
    // the longest saying) is never cut, and a design that cannot hold it whole on one card, drawn smaller to the least
    // sizes or after its isnad, gives the set to «المخطوطة» (or, where «المخطوطة» cannot either, «الورق» or «الهندسة»:
    // Ayat al-Kursi in the square, 10108 in the post). Before §٤: the six as above, the rest 12 at the most.
    // And a whole ayah stays the card's largest text (CLAUDE.md §11): in a design whose short lines are drawn larger by
    // their letters it is held whole only at its least, 64 px, else the set goes to «المخطوطة» (Ayat al-Kursi).
    // «المسجد النبوي» (add-on 0072-add204) 27: its text under the umbrellas' row (and on the square under its canopy).
    // «الأندلس» (add-on 0072-add203) 55: its text in the arch's opening, 606 px between its jambs by the round's frame.
    // «الروشان» (add-on 0072-add202) 25: its text in the shutter's panel, 676 px wide by the round's frame (the longest
    // ayah, hadith and saying, and the square's sets, go to «المخطوطة»)
    // cards255 a1a73b172 (Talal, 28 November: «نعم دخله»): the three last resorts hold every set again (add-on 0072-add158
    // §2.3), and the isnad is never alone on a card (add-on 0072-add111 §1). Add-ons 0072-add258 (the story's bands
    // 250 / 340) and 0072-add259 (the six windows' 44 px margin, their texts at 46) gave the cards more room: the six hold
    // more sets (rc3 → 28 November: tadhhib 76 → 62, goldleaf 71 → 66, tashjir 80 → 66, mamluk 60 → 43, zellige 79 → 74,
    // iznik 84 → 77); a set a design now cuts into a piece the rules do not allow goes to the last resort (decision 83,
    // decisions 382 and 385: «كوفي» 19 → 24, «الليل» 45 → 49, «الرخام» 30 → 31, «الروشان» 25 → 31, «المسجد النبوي»
    // 27 → 28, measured with the data after a1a73b172)
    const WINDOW: Partial<Record<Style, number>> = { tadhhib: 76, goldleaf: 71, tashjir: 80, mamluk: 60, zellige: 79, iznik: 84, iznik2: 84, night: 49, marble: 31, manuscript: 0, paper: 0, geometry: 0, kufic: 24, mihrab: 26, desert: 17, oasis: 25, roshan: 31, andalus: 55, madinah: 28 }
    for (const style of model.STYLES) expect(count[style] ?? 0, style).toBeLessThanOrEqual(WINDOW[style] ?? 12)
    // the new «إزنيق» (iznik2, Talal 1 December 10:28 and 15:32): «إزنيق الكلاسيكي»'s window point for point, so the very same count
    expect(count.iznik2 ?? 0).toBe(count.iznik ?? 0)
  }, 600_000)
})

/** The six whose text cards are their cover's shape grown (add-on 0072-add171, decision 72). */
const WINDOWS: Style[] = ['tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'iznik2']

describe('a text with no stop a card holds (add-on 0072-add162 §2)', () => {
  // the shape of Ibn Kathir on 5:92: a chain of narrators thousands of letters long, with no stop, clause or pause
  const chain = Array.from({ length: 400 }, (_, i) => (i % 2 ? 'حدثنا' : `فلان${i}`)).join(' ')
  const deck = deckBase('ar', 'تفسير', 'ayah', [{ id: 'k', label: 'ابن كثير', heading: 'ابن كثير', blocks: [{ kind: 'quote', text: chain, lang: 'ar', dir: 'rtl', source: 'تفسير ابن كثير' }], tone: 'ayah' }])
  it('every design cuts it between words, never inside one, its parts joined the text, «يتبع…» under each but the last (the seven drawn from the art too, in their larger frames)', async () => {
    for (const style of model.STYLES)
      for (const shape of model.SHAPES) {
        const x = model.layoutSectionX(deck.sections[0], draw.measureFor(deck, shape, style))
        // the six whose text cards are their cover's window: no card of a word or two (decision 72), the set in «المخطوطة»
        if (!x.fits && WINDOWS.includes(style)) continue
        expect(x.fits, `${style} ${shape}`).toBe(true)
        const parts = x.cards.flat().map((p) => p.text)
        expect(parts.length).toBeGreaterThan(1)
        expect(parts.join('')).toBe(chain)
        let at = 0
        for (const p of parts.slice(0, -1)) {
          at += p.length
          expect(/\s/.test(chain[at - 1]) && !/\s/.test(chain[at]), `${style} ${shape} cut at ${at}`).toBe(true)
        }
        expect(parts.map((p) => model.continues(deck.sections[0].blocks[0], p))).toEqual(parts.map((_, k) => k < parts.length - 1))
      }
    const { cards } = await drawn(deck, 'post', 'paper')
    expect(cards.filter((c) => c.recs.some((r) => r.text === 'يتبع…')).length).toBe(cards.filter((c) => c.page.kind === 'body').length - 1)
  }, 300_000)

  // add-on 0072-add163 §٤ fix 7: a tafsir with no stop that quotes a hadith («…», "…") and an ayah ({…}, ﴿…﴾, Ibn
  // Kathir's (…)) inside its chains: cut between words outside them only, never inside a quotation
  const quoted = [
    Array.from({ length: 120 }, (_, i) => (i % 2 ? 'حدثنا' : `فلان${i}`)).join(' '),
    '«' + Array.from({ length: 22 }, (_, i) => `كلمة${i}`).join(' ') + '»',
    Array.from({ length: 120 }, (_, i) => (i % 2 ? 'عن' : `راو${i}`)).join(' '),
    '{' + Array.from({ length: 18 }, (_, i) => `آية${i}`).join(' ') + '}',
    Array.from({ length: 80 }, (_, i) => (i % 2 ? 'قال' : `شيخ${i}`)).join(' '),
    '"' + Array.from({ length: 18 }, (_, i) => `حديث${i}`).join(' ') + '"',
    Array.from({ length: 80 }, (_, i) => (i % 2 ? 'أخبرنا' : `ثقة${i}`)).join(' '),
    '( ' + Array.from({ length: 16 }, (_, i) => `قرآن${i}`).join(' ') + ' ) [المائدة: 92]',
    Array.from({ length: 120 }, (_, i) => (i % 2 ? 'حدثنا' : `آخر${i}`)).join(' '),
  ].join(' ')
  const qdeck = deckBase('ar', 'تفسير', 'ayah', [{ id: 'q', label: 'ابن كثير', heading: 'ابن كثير', blocks: [{ kind: 'quote', text: quoted, lang: 'ar', dir: 'rtl', source: 'تفسير ابن كثير' }], tone: 'ayah' }])
  it('a tafsir with no stop quoting a hadith and an ayah: the last-resort cut only between words outside every quotation (add-on 0072-add163 §٤ fix 7)', async () => {
    const spans: [string, string][] = [['«', '»'], ['{', '}'], ['"', '"'], ['(', ')'], ['[', ']']]
    const inside = (at: number) =>
      spans.some(([o, c]) => {
        const open = quoted.lastIndexOf(o, at - 1)
        if (open < 0) return false
        const close = quoted.indexOf(c, open + 1)
        return close >= at
      })
    let cuts = 0
    for (const style of model.STYLES) {
      // a breath for vitest's worker between designs (a long run with none timed its reports out)
      await new Promise((ok) => setTimeout(ok, 0))
      for (const shape of model.SHAPES)
        for (const size of ['normal', 'larger'] as const) {
          const x = model.layoutSectionX(qdeck.sections[0], draw.measureFor(qdeck, shape, style, { size, urdu: 'nastaliq' }))
          // the six whose text cards are their cover's window (decision 72): what the window holds, or the set in «المخطوطة»;
          // and a design whose body is Scheherazade New 400, held by its letters at 55 px (decision 67): a quotation inside
          // the tafsir, never cut, may be taller than its smallest frame (the set then in «المخطوطة», as the builder does)
          if (!x.fits && (WINDOWS.includes(style) || L.leastPx('body', `${K.kitOf(style).body.weight} 10px ${K.kitOf(style).body.stack}`) > L.minPx('body'))) continue
          expect(x.fits, `${style} ${shape} ${size}`).toBe(true)
          const parts = x.cards.flat().map((p) => p.text)
          expect(parts.join('')).toBe(quoted)
          let at = 0
          for (const p of parts.slice(0, -1)) {
            at += p.length
            cuts++
            expect(inside(at), `${style} ${shape} ${size}: a cut at ${at} inside a quotation «${quoted.slice(at - 12, at + 12)}»`).toBe(false)
          }
        }
    }
    expect(cuts).toBeGreaterThan(100)
    // and spansOf itself, with a card of 300 letters: every cut outside the quotations
    const cut300 = model.spansOf(qdeck.sections[0].blocks[0], (t) => t.length < 300, false, true, true)
    expect(cut300.length).toBeGreaterThan(5)
    expect(cut300.every(([, b]) => b >= quoted.length || !inside(b))).toBe(true)
  }, 300_000)
})

/** The medallion's disc (web/public/art/medallion.png, its disc of radius 150 at the centre of 660), the ground of the
 *  name on «المخطوطة»'s cover: its darkest 5% against the name's lapis. */
function discLuminances(): number[] {
  const buf = fs.readFileSync(path.join(ROOT, 'web/public/art/medallion.png'))
  // a PNG decoded by hand: IHDR, the IDAT chunks inflated, each row unfiltered (8-bit RGB or RGBA)
  let p = 8
  let w = 0
  let h = 0
  let ch = 4
  const idat: Buffer[] = []
  while (p < buf.length) {
    const len = buf.readUInt32BE(p)
    const type = buf.toString('ascii', p + 4, p + 8)
    const data = buf.subarray(p + 8, p + 8 + len)
    if (type === 'IHDR') {
      w = data.readUInt32BE(0)
      h = data.readUInt32BE(4)
      ch = data[9] === 6 ? 4 : data[9] === 2 ? 3 : 0
      if (data[8] !== 8 || !ch) throw new Error('png kind')
    }
    if (type === 'IDAT') idat.push(data)
    p += 12 + len
  }
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const px = new Uint8Array(w * h * ch)
  const stride = w * ch
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1))
    for (let x = 0; x < stride; x++) {
      const a = x >= ch ? px[y * stride + x - ch] : 0
      const b = y ? px[(y - 1) * stride + x] : 0
      const c = x >= ch && y ? px[(y - 1) * stride + x - ch] : 0
      const pa = Math.abs(b - c)
      const pb = Math.abs(a - c)
      const pc = Math.abs(a + b - 2 * c)
      const pred = f === 0 ? 0 : f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      px[y * stride + x] = (row[x] + pred) & 255
    }
  }
  const out: number[] = []
  const r = 150 * (w / 660) * 0.8
  for (let y = 0; y < h; y += 2)
    for (let x = 0; x < w; x += 2) {
      if ((x - w / 2) ** 2 + (y - h / 2) ** 2 > r * r) continue
      const i = (y * w + x) * ch
      out.push(L.luminance([px[i], px[i + 1], px[i + 2], 1]))
    }
  return out.sort((a, b) => a - b)
}

describe('the grounds of the three first designs (add-on 0072-add162 §1)', () => {
  it('«المخطوطة»: the name in the shamsa at 4.5:1 on the medallion disc (its darkest 5%, under the name\'s middle)', () => {
    const lum = discLuminances()
    const p5 = lum[Math.floor(lum.length * 0.05)]
    const ink = L.luminance('#1e3a6b')
    expect((Math.max(ink, p5) + 0.05) / (Math.min(ink, p5) + 0.05)).toBeGreaterThanOrEqual(L.MIN_CONTRAST)
  })
})

describe('no limit to the cards: posts of 20 (add-on 0072-add162 §2)', () => {
  const body = (n: number) => Array.from({ length: n }, (_, i) => ({ kind: 'body' as const, section: { id: `s${i}`, label: '', heading: '', blocks: [] }, pieces: [], head: true }))
  it('45 cards chosen: 3 posts, each its cover and closing card, at most 20 cards, nothing dropped, in order', () => {
    const pages = model.postsOf(body(45))
    const covers = pages.flatMap((p, i) => (p.kind === 'cover' ? [i] : []))
    expect(covers.length).toBe(3)
    expect(pages.filter((p) => p.kind === 'closing').length).toBe(3)
    const runs = model.postRanges(pages)
    expect(runs.map((r) => [r.post, r.posts, r.from, r.to])).toEqual([
      [1, 3, 1, 20],
      [2, 3, 21, 40],
      [3, 3, 41, 51],
    ])
    for (const r of runs) {
      expect(r.to - r.from + 1).toBeLessThanOrEqual(L.POST_LIMIT)
      expect(pages[r.from - 1].kind).toBe('cover')
      expect(pages[r.to - 1].kind).toBe('closing')
    }
    const got = pages.filter((p) => p.kind === 'body').map((p) => (p as { section: { id: string } }).section.id)
    expect(got).toEqual(body(45).map((p) => p.section.id))
    // the corner «٣ من ٢٠» counts within the post
    expect(model.numberIn(pages, 21)).toEqual({ i: 2, n: 20 })
    expect(model.numberIn(pages, 50)).toEqual({ i: 11, n: 11 })
  })
  it('one post when it fits: the cover, the cards, the closing card, as before', () => {
    expect(model.postsOf(body(18)).map((p) => p.kind)).toEqual(['cover', ...Array(18).fill('body'), 'closing'])
    expect(model.postsOf(body(19)).filter((p) => p.kind === 'cover').length).toBe(2)
  })
  it('the default choice keeps every section; a long set drawn: «الجزء ١ من ٣» on each post\'s cover; the story one run', async () => {
    const deck = deckBase('ar', 'دروس', 'lesson', Array.from({ length: 9 }, (_, k) => ({ id: `s${k}`, label: `${k}`, heading: `القسم ${k}`, blocks: [explain('ar', 2600)], tone: 'lesson' as Tone })))
    const m = draw.measureFor(deck, 'post', 'paper')
    expect(model.defaultChoice(deck.sections, m)).toEqual(deck.sections.map((s) => s.id))
    const { pages, cards } = await drawn(deck, 'post', 'paper')
    const posts = model.postRanges(pages)
    expect(posts.length).toBeGreaterThan(1)
    const n = posts.length
    const digits = (x: number) => x.toLocaleString('ar-EG')
    posts.forEach((r, k) => expect(cards[r.from - 1].recs.map((x) => x.text)).toContain(`الجزء ${digits(k + 1)} من ${digits(n)}`))
    expect(pages.filter((p) => p.kind === 'body').length).toBe(deck.sections.reduce((a, s) => a + model.layoutSection(s, m).length, 0))
    const story = draw.layoutFor(deck, 'story', deck.sections, 'paper')
    expect(story.filter((p) => p.kind === 'cover').length).toBe(1)
    expect(story.length).toBeGreaterThan(20)
  }, 300_000)
})
