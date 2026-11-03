import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

// Add-on 0072-add114, ported to 1.1.1 (24) by add-on 0072-add116 (the three designs of 1.1 alone): the ayah in
// «الورق» «المخطوطة» «الهندسة» in the Complex's «KFGQPC HAFS Uthmanic Script» (Ver13, the reader's own copy,
// registered as «Cards Hafs») with source (أ)'s text as it is. 1.1.0 (23) drew it in Amiri Bold, which displaced its
// marks (a waqf mark floating between words, a damma over the wrong letter) and dotted its final yeh.
//   1. The marks over the Mushaf: each of the 6,236 ayat (data/processed/quran.jsonl, source (أ)) laid out in each
//      design on the post as the builder lays it out, and every ayah line it gives compared:
//      - its face: «Cards Hafs» at weight 400, nothing else;
//      - its words: the lines joined, word for word and code point for code point, are the ayah's text and its number
//        (the face's end-of-ayah ornament), so no mark is dropped, added or moved to another word;
//      - its glyphs: the line measured in «Cards Hafs» with two different faces after it (serif, monospace) gives the
//        same advance and the same ink box to the hundredth of a pixel, so every letter and mark is drawn by Ver13
//        and placed by Ver13's own mark positioning, none by a face after it.
//      A control first: the same measure tells Amiri's line from Ver13's, and finds a glyph Ver13 lacks.
//   2. Ayat al-Kursi drawn as it is drawn (the size each card is drawn at) in the three designs at the three sizes: the
//      same three checks, and no two of its lines nearer than 10 px of ink (LINE_GAP), nor its last line and its place.
//      Every line drawn is read from the canvas's own fillText, wrapped in the page (no hook in the app).
//   3. Against a return: Ayat al-Kursi's first card in each design, inside the page's margins (the writing frame of
//      the three: «المخطوطة» its inner gold rule, «الورق» 40 px, «الهندسة» 30 px), compared with the reference image
//      kept with this test (v2-0072-cards-ayah-face.spec.ts-snapshots/, made by the same code on cards-styles-0072
//      e9e071d8).
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-ayah-face --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'drawn on the phone project like the builder')
test.describe.configure({ timeout: 1_800_000 })

const STYLES = ['manuscript', 'paper', 'geometry'] as const
const QURAN = path.resolve(import.meta.dirname, '../../data/processed/quran.jsonl')
// Ayat al-Kursi in source (أ) (worker/test/cards-illuminated-0072.test.ts).
const KURSI =
  'اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَّهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَن ذَا الَّذِي يَشْفَعُ عِندَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِّنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ'

type Ayah = { s: number; a: number; text: string }

/** In the page: the ayat laid out in the designs and their lines checked; `drawn` at the size each card is drawn at. */
async function marks(arg: { ayat: Ayah[]; styles: readonly string[]; shapes: string[]; drawn: boolean; sample: string }) {
  const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
  const draw = await load('/src/v2/cards/draw.ts')
  const dig = (n: number) => String(n).replace(/\d/g, (x) => '٠١٢٣٤٥٦٧٨٩'[Number(x)])
  const deckOf = (x: Ayah) => ({
    title: 'الآية', lang: 'ar', dir: 'rtl', quoteNote: null, tone: 'ayah', fileBase: 'x',
    sections: [{ id: 'ayah', label: 'الآية', heading: 'الآية', blocks: [{ kind: 'ayah', text: x.text, num: dig(x.a), ref: `${x.s} ✦ ${dig(x.a)}`, source: 'نص المصحف ✦ المصحف الإلكتروني' }] }],
  })
  await draw.loadFonts(deckOf(arg.ayat[0]))
  const c = document.createElement('canvas').getContext('2d')!
  c.direction = 'rtl'
  const box = (font: string, t: string) => {
    c.font = font
    const m = c.measureText(t)
    return [m.width, m.actualBoundingBoxLeft, m.actualBoundingBoxRight, m.actualBoundingBoxAscent, m.actualBoundingBoxDescent].map((v) => v.toFixed(2)).join(',')
  }
  /** Whether every glyph of a line is the face's own: the same measures with two different faces after it. */
  const own = (face: string, t: string) => box(`40px ${face}, serif`, t) === box(`40px ${face}, monospace`, t)
  const control = {
    // Amiri and Ver13 draw a line apart (the check would see the old face); a letter Ver13 lacks (Cyrillic, Latin) is found.
    amiriApart: box('40px "Cards Hafs", serif', arg.sample) !== box('700 40px "Amiri Arabic", serif', arg.sample),
    lackFound: !own('"Cards Hafs"', `${arg.sample} Жmw`),
  }
  const seen = new Map<string, boolean>()
  const bad: string[] = []
  const left: string[] = []
  let lines = 0
  let cards = 0
  for (const style of arg.styles)
    for (const shape of arg.shapes)
      for (const x of arg.ayat) {
        const got: { font: string; lines: string[] }[] = draw.ayahLinesOf(deckOf(x), shape, style, arg.drawn)
        const where = `${style} ${shape} ${x.s}:${x.a}`
        if (!got.length) {
          // no card holds one of its parts even drawn smaller: the builder leaves it out with its line (not a mark)
          left.push(where)
          continue
        }
        cards += got.length
        const words = got.flatMap((g) => g.lines.join(' ').split(/\s+/)).join(' ')
        if (words !== `${x.text.trim()} ${dig(x.a)}`.split(/\s+/).join(' ')) bad.push(`${where}: not its text word for word`)
        for (const g of got) {
          if (!/^(400 )?[\d.]+px "Cards Hafs"/.test(g.font)) bad.push(`${where}: in ${g.font}`)
          for (const l of g.lines) {
            lines++
            let ok = seen.get(l)
            if (ok === undefined) seen.set(l, (ok = own('"Cards Hafs"', l)))
            if (!ok) bad.push(`${where}: a glyph not Ver13's in «${l.slice(0, 30)}»`)
          }
        }
      }
  return { control, bad: bad.slice(0, 40), nbad: bad.length, left, lines, cards }
}

test('the marks over the Mushaf: the 6,236 ayat in the three designs, every line in Ver13, word for word (add-on 0072-add114 §3)', async ({ page }) => {
  test.skip(!fs.existsSync(QURAN), 'data/processed/quran.jsonl (source (أ)) is not in this tree')
  const ayat: Ayah[] = fs
    .readFileSync(QURAN, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => JSON.parse(l) as { sura: number; aya: number; text: string })
    .map((j) => ({ s: j.sura, a: j.aya, text: j.text }))
  expect(ayat).toHaveLength(6236)
  await page.goto('/?lang=ar&theme=light')
  // by a tenth of the Mushaf at a time (one call over the whole would hold the page too long)
  let lines = 0
  const bad: string[] = []
  const left: string[] = []
  for (let i = 0; i < ayat.length; i += 640) {
    const r = await page.evaluate(marks, { ayat: ayat.slice(i, i + 640), styles: STYLES, shapes: ['post'], drawn: false, sample: KURSI.slice(0, 60) })
    expect(r.control).toEqual({ amiriApart: true, lackFound: true })
    lines += r.lines
    bad.push(...r.bad)
    left.push(...r.left)
  }
  test.info().annotations.push({ type: 'lines', description: String(lines) }, { type: 'left out', description: left.join('; ') || '-' })
  console.log(`marks: ${lines} lines checked; left out (no card holds a part): ${left.join('; ') || 'none'}`)
  expect(bad).toEqual([])
  // an ayah no card holds is left out of its set with its line, never cut elsewhere: a handful in the smallest frames
  expect(left.length).toBeLessThan(10)
})

test('Ayat al-Kursi as drawn, the three designs at the three sizes: Ver13, word for word, its lines 10 px apart (add-on 0072-add114 §3)', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await page.evaluate(marks, { ayat: [{ s: 2, a: 255, text: KURSI }], styles: STYLES, shapes: ['post', 'story', 'square'], drawn: true, sample: KURSI.slice(0, 60) })
  expect(r.control).toEqual({ amiriApart: true, lackFound: true })
  expect(r.bad).toEqual([])
  // No line of the ayah nearer than 10 px of ink to the line under it.
  const gaps = await page.evaluate(async (KURSI) => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    type Log = { text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline }
    // every line the cards write, card by card (a card is a canvas of its own), read from fillText itself
    const g = { __cardsLog: undefined as Log[][] | undefined }
    const raw = CanvasRenderingContext2D.prototype.fillText
    const cards = new WeakMap<HTMLCanvasElement, Log[]>()
    CanvasRenderingContext2D.prototype.fillText = function (this: CanvasRenderingContext2D, t: string, x: number, y: number, mw?: number) {
      if (g.__cardsLog && this.canvas.width === 1080 && this.canvas.height >= 1080) {
        let log = cards.get(this.canvas)
        if (!log) cards.set(this.canvas, (log = [])), g.__cardsLog.push(log)
        const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? '30')
        log.push({ text: t, font: this.font, px, x, y, align: this.textAlign, dir: this.direction === 'ltr' ? 'ltr' : 'rtl', baseline: this.textBaseline })
      }
      return mw === undefined ? raw.call(this, t, x, y) : raw.call(this, t, x, y, mw)
    }
    const deck = { title: 'الآية', lang: 'ar', dir: 'rtl', quoteNote: null, tone: 'ayah', fileBase: 'x', sections: [{ id: 'ayah', label: 'الآية', heading: 'الآية', blocks: [{ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني' }] }] }
    await draw.loadFonts(deck)
    const ink = (e: Log) => {
      const c = document.createElement('canvas')
      c.width = 1080
      c.height = 1920
      const x = c.getContext('2d', { willReadFrequently: true })!
      x.font = e.font
      x.textAlign = e.align
      x.direction = e.dir
      x.textBaseline = e.baseline
      x.fillText(e.text, e.x, e.y)
      const y0 = Math.max(0, Math.floor(e.y - e.px * 2))
      const h = Math.min(1920 - y0, Math.ceil(e.px * 4))
      const d = x.getImageData(0, y0, 1080, h).data
      const top = new Map<number, number>()
      const bot = new Map<number, number>()
      for (let yy = 0; yy < h; yy++)
        for (let xx = 0; xx < 1080; xx++)
          if (d[(yy * 1080 + xx) * 4 + 3] > 24) {
            if (!top.has(xx)) top.set(xx, yy + y0)
            bot.set(xx, yy + y0)
          }
      return { top, bot }
    }
    const out: { form: string; min: number }[] = []
    for (const style of ['manuscript', 'paper', 'geometry'])
      for (const shape of ['post', 'story', 'square']) {
        const pages = draw.layoutFor(deck, shape, deck.sections, style)
        g.__cardsLog = []
        await draw.drawCards({ deck, shape, style, pages, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1)
        let min = 1e9
        for (const log of g.__cardsLog) {
          const ls = log.filter((e) => /Cards Hafs/.test(e.font))
          if (!ls.length) continue
          // each ayah line against the next line drawn under it (another ayah line, or its place)
          const below = log.filter((e) => e.y > ls[0].y - 1).sort((a, b) => a.y - b.y)
          for (let i = 0; i + 1 < below.length; i++) {
            if (!/Cards Hafs/.test(below[i].font)) continue
            const a = ink(below[i])
            const b = ink(below[i + 1])
            for (const [x, v] of a.bot)
              for (let k = -3; k <= 3; k++) {
                const t = b.top.get(x + k)
                if (t !== undefined && t - v < min) min = t - v
              }
          }
        }
        out.push({ form: `${style} ${shape}`, min })
        g.__cardsLog = undefined
      }
    CanvasRenderingContext2D.prototype.fillText = raw
    return out
  }, KURSI)
  test.info().annotations.push({ type: 'gaps', description: JSON.stringify(gaps) })
  for (const x of gaps) expect(x.min, x.form).toBeGreaterThanOrEqual(10)
})

test('against a return: Ayat al-Kursi’s first card in each design, its writing frame, as the reference (add-on 0072-add114 §4)', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  for (const style of STYLES) {
    const png = await page.evaluate(
      async ({ KURSI, style }) => {
        const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
        const draw = await load('/src/v2/cards/draw.ts')
        const deck = { title: 'الآية', lang: 'ar', dir: 'rtl', quoteNote: null, tone: 'ayah', fileBase: 'x', sections: [{ id: 'ayah', label: 'الآية', heading: 'الآية', blocks: [{ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني' }] }] }
        await draw.loadFonts(deck)
        const pages = draw.layoutFor(deck, 'post', deck.sections, style)
        const at = pages.findIndex((p: { kind: string }) => p.kind === 'body')
        // the whole set drawn (a section's cards share one size), its first ayah card kept
        const card = (await draw.drawCards({ deck, shape: 'post', style, pages, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1))[at]
        // the writing frame's box (cards-styles-0072's writingFrame for the three: inside the page's margins), at half size
        const m = style === 'manuscript' ? 50.75 : style === 'paper' ? 40 : 30
        const rs = [{ x0: m, x1: card.width - m, top: m, bottom: card.height - m }]
        const x0 = Math.max(0, Math.min(...rs.map((r) => r.x0)))
        const x1 = Math.min(card.width, Math.max(...rs.map((r) => r.x1)))
        const y0 = Math.max(0, Math.min(...rs.map((r) => r.top)))
        const y1 = Math.min(card.height, Math.max(...rs.map((r) => r.bottom)))
        const c = document.createElement('canvas')
        c.width = Math.round((x1 - x0) / 2)
        c.height = Math.round((y1 - y0) / 2)
        const x = c.getContext('2d')!
        x.imageSmoothingQuality = 'high'
        x.drawImage(card, x0, y0, x1 - x0, y1 - y0, 0, 0, c.width, c.height)
        return c.toDataURL('image/png').split(',')[1]
      },
      { KURSI, style },
    )
    expect(Buffer.from(png, 'base64')).toMatchSnapshot(`kursi-${style}.png`, { maxDiffPixelRatio: 0.002 })
  }
})
