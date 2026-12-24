import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from '@playwright/test'

// Add-on 0072-add114: the ayah in every one of the ten designs in the Complex's «KFGQPC HAFS Uthmanic Script» (Ver13,
// the reader's own copy, registered as «Cards Hafs») with source (أ)'s text as it is. «الورق» «المخطوطة» «الهندسة»
// drew it in Amiri Bold, which displaced its marks (a waqf mark floating between words, a damma over the wrong letter)
// and dotted its final yeh.
//   1. The marks over the Mushaf: each of the 6,236 ayat (data/processed/quran.jsonl, source (أ)) laid out in each
//      design on the post as the builder lays it out, and every ayah line it gives compared:
//      - its face: «Cards Hafs» at weight 400, nothing else;
//      - its words: the lines joined, word for word and code point for code point, are the ayah's text and its number
//        (the face's end-of-ayah ornament), so no mark is dropped, added or moved to another word;
//      - its glyphs: the line measured in «Cards Hafs» with two different faces after it (serif, monospace) gives the
//        same advance and the same ink box to the hundredth of a pixel, so every letter and mark is drawn by Ver13
//        and placed by Ver13's own mark positioning, none by a face after it.
//      A control first: the same measure tells Amiri's line from Ver13's, and finds a glyph Ver13 lacks.
//   2. Ayat al-Kursi drawn as it is drawn (the size each card is drawn at) in the ten designs at the three sizes: the
//      same three checks; in the three first designs, no two of its lines nearer than 10 px of ink (LINE_GAP).
//   3. Against a return: Ayat al-Kursi's first card in each design, its writing frame, compared with the reference
//      image kept with this test (v2-0072-cards-ayah-face.spec.ts-snapshots/), taken on the Mac and compared there.
//   BASE_URL=http://localhost:5241 npx playwright test v2-0072-cards-ayah-face --project=mobile
test.use({ serviceWorkers: 'block' })
test.skip(({ isMobile }) => !isMobile, 'drawn on the phone project like the builder')
test.describe.configure({ timeout: 1_800_000 })

const STYLES = ['manuscript', 'paper', 'geometry', 'tadhhib', 'goldleaf', 'tashjir', 'mamluk', 'zellige', 'iznik', 'kufic'] as const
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

test('the marks over the Mushaf: the 6,236 ayat in the ten designs, every line in Ver13, word for word (add-on 0072-add114 §3)', async ({ page }) => {
  test.skip(!fs.existsSync(QURAN), 'data/processed/quran.jsonl (source (أ)) is not in this tree')
  // 62,360 layouts: a quarter of an hour, more on a busy machine
  test.setTimeout(2 * 3_600_000)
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
  const byStyle = left.reduce<Record<string, number>>((a, w) => ((a[w.split(' ')[0]] = (a[w.split(' ')[0]] ?? 0) + 1), a), {})
  console.log(`marks: ${lines} lines checked; ayat no card of a design holds at the least sizes: ${JSON.stringify(byStyle)}`)
  expect(bad).toEqual([])
  // Add-on 0072-add162 §1: no text under its least size (45 px for the ayah), so in the seven designs drawn from the art
  // (their frames from 422 × 327 px) an ayah whose part between two waqf marks is longer than the frame holds is never
  // cut elsewhere: the builder draws its set in the first design that holds it (CardsSheet). The three first designs
  // hold every ayah of the Mushaf.
  expect(left.filter((w) => /^(manuscript|paper|geometry) /.test(w))).toEqual([])
})

// Add-on 0072-add158 §2.5: the marks over the Mushaf in the ten designs at the three sizes, each card at the size it is
// drawn at (an ayah alone grown to fill its frame, a long ayah's cards at one size: draw.ts ayahLinesOf), the three
// checks of the first test, and, measured here on each line's own ink (the line drawn alone, its columns' top and bottom):
//   - no line opens with a waqf mark, the sajda mark, a small high letter or the ayah's number (۞ opens its ayah);
//   - no two lines of an ayah nearer than 10 px of ink (LINE_GAP), each column against its neighbours 3 px either way,
//     the lines aligned as they are drawn (centred, or from the right);
//   - every line's ink inside the design's writing frame across (draw.ts writingFrame: no letter or mark cut at its sides).
// By a tenth of the Mushaf at a time; CARDS_MARKS_STYLES and CARDS_MARKS_SHAPES run it in parts (the numbers of each part
// in its annotations, MARKS_OUT=<file> appends them as JSON lines).
const MARK_STYLES = (process.env.CARDS_MARKS_STYLES ? process.env.CARDS_MARKS_STYLES.split(',') : [...STYLES]) as string[]
const MARK_SHAPES = (process.env.CARDS_MARKS_SHAPES ?? 'post,story,square').split(',')
/** For a quick look after a change to how a short ayah grows: the ayat of at most this many letters only (unset: all). */
const MARK_MAX_LEN = Number(process.env.CARDS_MARKS_MAX_LEN ?? Infinity)
// The ayat laid out in one page.evaluate (the «as drawn» parts): 640 by default; fewer where the browser's memory is
// smaller (a private repository's Linux runner has 8 GB, and «mamluk square» took Chrome's page to 5.8 GB on 640: run
// 46283231674). The same ayat, the same checks, in more and smaller passes.
const MARK_CHUNK = Number(process.env.CARDS_MARKS_CHUNK ?? 640)
// A fresh page for each pass (CARDS_MARKS_FRESH=1): Chrome's page kept growing across the passes of «mamluk square»,
// its low points 2.4, 2.9, 3.2, 3.6, 3.9 GB pass after pass with chunks of 160, up to 6.9 GB (run 46285187664).
const MARK_FRESH = process.env.CARDS_MARKS_FRESH === '1'

async function marksDrawn(arg: { ayat: Ayah[]; style: string; shape: string; sample: string }) {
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
  const own = (face: string, t: string) => box(`40px ${face}, serif`, t) === box(`40px ${face}, monospace`, t)
  const control = {
    amiriApart: box('40px "Cards Hafs", serif', arg.sample) !== box('700 40px "Amiri Arabic", serif', arg.sample),
    lackFound: !own('"Cards Hafs"', `${arg.sample} Жmw`),
  }
  // a line's ink alone: drawn from its left end at `pad`, middle baseline; per column its top and bottom about the middle
  const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const profiles = new Map<string, { w: number; pad: number; top: Float32Array; bot: Float32Array; left: number; right: number }>()
  const profile = (font: string, t: string) => {
    const key = `${font}|${t}`
    const got = profiles.get(key)
    if (got) return got
    const px = parseFloat(/(\d+(?:\.\d+)?)px/.exec(font)?.[1] ?? '40')
    ink.font = font
    ink.direction = 'rtl'
    const w = ink.measureText(t).width
    const pad = Math.ceil(px)
    const cv = ink.canvas
    cv.width = Math.ceil(w) + 2 * pad
    cv.height = Math.ceil(px * 4)
    ink.font = font
    ink.direction = 'rtl'
    ink.textAlign = 'left'
    ink.textBaseline = 'middle'
    ink.fillText(t, pad, cv.height / 2)
    const d = ink.getImageData(0, 0, cv.width, cv.height).data
    const top = new Float32Array(cv.width).fill(Infinity)
    const bot = new Float32Array(cv.width).fill(-Infinity)
    let left = Infinity
    let right = -Infinity
    for (let y = 0; y < cv.height; y++)
      for (let x = 0; x < cv.width; x++)
        if (d[(y * cv.width + x) * 4 + 3] > 24) {
          const v = y - cv.height / 2
          if (v < top[x]) top[x] = v
          if (v > bot[x]) bot[x] = v
          if (x < left) left = x
          if (x > right) right = x
        }
    const out = { w, pad, top, bot, left, right }
    if (profiles.size > 4000) profiles.clear()
    profiles.set(key, out)
    return out
  }
  const frame = draw.writingFrame(arg.style, arg.shape).rects[0] as { x0: number; x1: number }
  const seen = new Map<string, boolean>()
  const bad: string[] = []
  const left: string[] = []
  let lines = 0
  let minGap = 1e9
  let gapAt = ''
  let maxOut = -1e9
  for (const x of arg.ayat) {
    const got: { font: string; lines: string[]; lh: number; align: 'center' | 'right'; x0: number; x1: number }[] = draw.ayahLinesOf(deckOf(x), arg.shape, arg.style, true)
    const where = `${arg.style} ${arg.shape} ${x.s}:${x.a}`
    if (!got.length) {
      left.push(where)
      continue
    }
    const words = got.flatMap((g) => g.lines.join(' ').split(/\s+/)).join(' ')
    if (words !== `${x.text.trim()} ${dig(x.a)}`.split(/\s+/).join(' ')) bad.push(`${where}: not its text word for word`)
    for (const g of got) {
      if (!/^(400 )?[\d.]+px "Cards Hafs"/.test(g.font)) bad.push(`${where}: in ${g.font}`)
      // where each line's left end lies on the card, as drawn (centred in its box, or from its right)
      const at = (p: { w: number }) => (g.align === 'center' ? (g.x0 + g.x1) / 2 - p.w / 2 : g.x1 - p.w)
      const ps = g.lines.map((l) => profile(g.font, l))
      g.lines.forEach((l, i) => {
        lines++
        let ok = seen.get(l)
        if (ok === undefined) seen.set(l, (ok = own('"Cards Hafs"', l)))
        if (!ok) bad.push(`${where}: a glyph not Ver13's in «${l.slice(0, 30)}»`)
        // (۞, the hizb's mark, opens its ayah in source (أ): at the head of its first line, as words checks above)
        if (/^[\u06D6-\u06DD\u06DF-\u06ED\u0660-\u0669]/.test(l.trim())) bad.push(`${where}: a line opens with «${l.trim().slice(0, 2)}»`)
        const p = ps[i]
        const x0 = at(p) + p.left - p.pad
        const x1 = at(p) + p.right - p.pad + 1
        const out = Math.max(frame.x0 - x0, x1 - frame.x1)
        if (out > maxOut) maxOut = out
        if (out > 0) bad.push(`${where}: «${l.slice(0, 20)}» ${out.toFixed(1)} px past the frame`)
      })
      for (let i = 0; i + 1 < ps.length; i++) {
        const a = ps[i]
        const b = ps[i + 1]
        // a column of the upper line in the lower's columns
        const shift = at(a) - a.pad - (at(b) - b.pad)
        let need = -1e9
        for (let xa = 0; xa < a.bot.length; xa++) {
          if (a.bot[xa] === -Infinity) continue
          for (let k = -3; k <= 3; k++) {
            const xb = Math.round(xa + shift) + k
            if (xb < 0 || xb >= b.top.length || b.top[xb] === Infinity) continue
            need = Math.max(need, a.bot[xa] - b.top[xb])
          }
        }
        if (need === -1e9) continue
        const gap = g.lh - need
        if (gap < minGap) {
          minGap = gap
          gapAt = `${where} line ${i + 1}`
        }
        if (gap < 10) bad.push(`${where}: lines ${i + 1} and ${i + 2} ${gap.toFixed(1)} px apart`)
      }
    }
  }
  return { control, bad: bad.slice(0, 40), nbad: bad.length, left, lines, minGap, gapAt, maxOut }
}

for (const style of MARK_STYLES)
  for (const shape of MARK_SHAPES)
    test(`the marks over the Mushaf as drawn: ${style} ${shape}, the 6,236 ayat, line heads, 10 px between lines, inside the frame (add-on 0072-add158 §2.5)`, async ({ page }) => {
      test.skip(!fs.existsSync(QURAN), 'data/processed/quran.jsonl (source (أ)) is not in this tree')
      // a design drawn from the art grows each short ayah to fill its frame, size by size: up to an hour a part on a busy machine
      test.setTimeout(4 * 3_600_000)
      const ayat: Ayah[] = fs
        .readFileSync(QURAN, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { sura: number; aya: number; text: string })
        .map((j) => ({ s: j.sura, a: j.aya, text: j.text }))
        .filter((x) => x.text.length <= MARK_MAX_LEN)
      if (MARK_MAX_LEN === Infinity) expect(ayat).toHaveLength(6236)
      await page.goto('/?lang=ar&theme=light')
      const t0 = Date.now()
      let lines = 0
      let minGap = 1e9
      let gapAt = ''
      let maxOut = -1e9
      const bad: string[] = []
      const left: string[] = []
      for (let i = 0; i < ayat.length; i += MARK_CHUNK) {
        // the development server reloads its pages when a file it serves changes: the part again on a fresh page
        if (MARK_FRESH && i > 0) await page.goto('/?lang=ar&theme=light')
        let r: Awaited<ReturnType<typeof marksDrawn>> | null = null
        for (let t = 0; !r; t++)
          try {
            r = await page.evaluate(marksDrawn, { ayat: ayat.slice(i, i + MARK_CHUNK), style, shape, sample: KURSI.slice(0, 60) })
          } catch (e) {
            if (t >= 2 || !/context was destroyed|navigation/.test(String(e))) throw e
            await page.goto('/?lang=ar&theme=light')
          }
        expect(r.control).toEqual({ amiriApart: true, lackFound: true })
        lines += r.lines
        if (r.minGap < minGap) [minGap, gapAt] = [r.minGap, r.gapAt]
        maxOut = Math.max(maxOut, r.maxOut)
        bad.push(...r.bad)
        left.push(...r.left)
      }
      const part = { style, shape, ...(MARK_MAX_LEN === Infinity ? {} : { maxLen: MARK_MAX_LEN }), ayat: ayat.length - left.length, lines, minGap: +minGap.toFixed(1), gapAt, maxOut: +maxOut.toFixed(1), left, bad: bad.length, seconds: Math.round((Date.now() - t0) / 1000) }
      test.info().annotations.push({ type: 'marks', description: JSON.stringify(part) })
      if (process.env.MARKS_OUT) fs.appendFileSync(process.env.MARKS_OUT, `${JSON.stringify(part)}\n`)
      console.log(`marks drawn ${style} ${shape}: ${JSON.stringify(part)}`)
      expect(bad).toEqual([])
      // add-on 0072-add162 §1: at the least sizes an ayah whose part between two waqf marks is longer than a frame holds
      // is never cut elsewhere, and the builder draws its set in the first design that holds it (CardsSheet). The three
      // first designs hold all but a handful (manuscript square: al-Nisa 23, which «الورق» holds); the art's frames fewer.
      if (['manuscript', 'paper', 'geometry'].includes(style)) expect(left.length).toBeLessThan(10)
    })

test('Ayat al-Kursi as drawn, the ten designs at the three sizes: Ver13, word for word, its lines 10 px apart (add-on 0072-add114 §3)', async ({ page }) => {
  await page.goto('/?lang=ar&theme=light')
  const r = await page.evaluate(marks, { ayat: [{ s: 2, a: 255, text: KURSI }], styles: STYLES, shapes: ['post', 'story', 'square'], drawn: true, sample: KURSI.slice(0, 60) })
  expect(r.control).toEqual({ amiriApart: true, lackFound: true })
  expect(r.bad).toEqual([])
  // The three first designs: no line of the ayah nearer than 10 px of ink to the line under it (the seven are measured
  // so in v2-0072-cards-illuminated.spec.ts).
  const gaps = await page.evaluate(async (KURSI) => {
    const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
    const draw = await load('/src/v2/cards/draw.ts')
    type Log = { text: string; font: string; px: number; x: number; y: number; align: CanvasTextAlign; dir: 'rtl' | 'ltr'; baseline: CanvasTextBaseline }
    const g = globalThis as unknown as { __cardsLog?: Log[][] }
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
    return out
  }, KURSI)
  test.info().annotations.push({ type: 'gaps', description: JSON.stringify(gaps) })
  for (const x of gaps) expect(x.min, x.form).toBeGreaterThanOrEqual(10)
})

test('against a return: Ayat al-Kursi’s first card in each design, its writing frame, as the reference (add-on 0072-add114 §4)', async ({ page }) => {
  test.skip(process.platform === 'linux', 'the reference pictures are the Mac\'s, drawn by its font engine: compared on the Mac')
  await page.goto('/?lang=ar&theme=light')
  for (const style of STYLES) {
    const png = await page.evaluate(
      async ({ KURSI, style }) => {
        const load = new Function('u', 'return import(u)') as (u: string) => Promise<Record<string, any>>
        const draw = await load('/src/v2/cards/draw.ts')
        const deck = { title: 'الآية', lang: 'ar', dir: 'rtl', quoteNote: null, tone: 'ayah', fileBase: 'x', sections: [{ id: 'ayah', label: 'الآية', heading: 'الآية', blocks: [{ kind: 'ayah', text: KURSI, num: '٢٥٥', ref: 'سورة البقرة ✦ ٢٥٥', source: 'نص المصحف ✦ المصحف الإلكتروني' }] }] }
        await draw.loadFonts(deck)
        // add-on 0072-add172 §٤ (decision 83): a design that cannot hold the ayah whole on one card gives the set to
        // «المخطوطة»; it has no card of its own here
        const model = await load('/src/v2/cards/model.ts')
        if (model.unfitIn(deck.sections, draw.measureFor(deck, 'post', style)).length) return model.unfitIn(deck.sections, draw.measureFor(deck, 'post', 'manuscript')).length ? 'none holds it' : null
        const pages = draw.layoutFor(deck, 'post', deck.sections, style)
        const at = pages.findIndex((p: { kind: string }) => p.kind === 'body')
        // the whole set drawn (a section's cards share one size), its first ayah card kept
        const card = (await draw.drawCards({ deck, shape: 'post', style, pages, corner: '{i} من {n}', appName: '«مسلم»', storeLine: '«مسلم» ✦ App Store', storeUrl: 'https://apps.apple.com/app/id6822315551', scanHint: '' }, 1))[at]
        // the writing frame's box, at half size
        const rs = draw.writingFrame(style, 'post').rects as { x0: number; x1: number; top: number; bottom: number }[]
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
    expect(png, style).not.toBe('none holds it')
    if (png === null) {
      test.info().annotations.push({ type: 'kursi in «المخطوطة»', description: style })
      continue
    }
    expect(Buffer.from(png, 'base64')).toMatchSnapshot(`kursi-${style}.png`, { maxDiffPixelRatio: 0.002 })
  }
})
