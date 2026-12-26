// Amiri's lam ligatures, word by word (add-on 0072-add198 §2, every card drawn in Amiri). Amiri joins «لخ», «لح» and
// «لج» into one ligature (its rlig feature), and «الخير» reads «انخير» at a card's sizes. The fix the round's mockups
// make with `font-feature-settings: "rlig" 0` on a span, here: the same files of Amiri registered once more as
// «Cards Amiri NR» with that setting (FontFace's featureSettings, as the CSS descriptor), and each such word drawn in it.
// Never a whole block: rlig 0 also parts «لا»/«لأ»/«لإ»/«لآ» («للإمام» in a source line) and the ligature of «الله»,
// so a word with one of those is never drawn so, and a line keeps every other word in the face it was given. A line
// with no such word is drawn as it was, in one call.
// The files are the app's own two (styles/amiri-text.css, its pause marks by their word), so a line has them at one
// height in both faces, and the app carries each weight once.
import amiri400 from '../../quran/fonts/amiri-arabic-400-waqf.woff2?url'
import amiri700 from '../../quran/fonts/amiri-arabic-700-waqf.woff2?url'

export const NR_FAMILY = 'Cards Amiri NR'
/** The family the app registers Amiri under (styles/amiri-text.css), in every Amiri stack of the cards. */
const AMIRI = '"Amiri Arabic"'
/** Amiri's own range there (styles/amiri-text.css), so the NR face draws the same letters and nothing else. */
const AMIRI_RANGE = 'U+0020, U+00A0, U+0600-06FF, U+0750-077F, U+0870-08FF, U+FB50-FDFF, U+FE70-FEFF, U+200C-200F, U+25CC'

/** The marks between two letters (harakat, the superscript alef, the Quranic marks): skipped when the letters are read. */
const MARKS = /[ً-ٰٟۖ-ۭ]/g
/** A word Amiri draws with the lam ligature that misreads: lam then khah, hah or jeem (marks between them or not). */
const LIGATED = /ل[خحج]/
/** A word rlig 0 would break: a lam-alef or the name of Allah. */
const KEEP = /ل[اأإآٱ]|لله/

/** Whether a word is drawn in the NR face (add-on 0072-add198 §2). */
export function needsNr(word: string): boolean {
  const w = word.replace(MARKS, '')
  return LIGATED.test(w) && !KEEP.test(w)
}

/** Whether a font string is drawn in Amiri: its first family (after ﷺ's «Cards Salawat») is Amiri, not a stack that
 *  only falls back to it. */
export const isAmiri = (font: string) => {
  const stack = font.replace(/^.*?\d+(?:\.\d+)?px\s*/, '').split(',').map((x) => x.trim())
  return stack.find((x) => x && x !== '"Cards Salawat"') === AMIRI
}
/** The same font in the NR face (its stack otherwise the same, so a letter it lacks falls through as before). */
export const nrFont = (font: string) => font.replace(AMIRI, `"${NR_FAMILY}", ${AMIRI}`)

/** Whether a line has a word to draw in the NR face. */
export const lineNeedsNr = (font: string, t: string) => isAmiri(font) && LIGATED.test(t.replace(MARKS, '')) && t.split(/\s+/).some(needsNr)

type Run = { text: string; nr: boolean }
/** A line as runs of words in one face each, the spaces with the run before them; one run when every word with a lam
 *  in it is drawn in the NR face, or none is. */
function runsOf(t: string): Run[] {
  const parts = t.split(/(\s+)/)
  const words = parts.filter((p, i) => i % 2 === 0 && p)
  const lam = words.filter((w) => w.includes('ل'))
  if (lam.every(needsNr)) return [{ text: t, nr: true }]
  const out: Run[] = []
  parts.forEach((p, i) => {
    if (!p) return
    const nr = i % 2 === 0 ? needsNr(p) : (out.at(-1)?.nr ?? false)
    const last = out.at(-1)
    if (last && last.nr === nr) last.text += p
    else out.push({ text: p, nr })
  })
  return out
}

/** The width of a line as fillNr draws it. */
export function nrWidth(ctx: CanvasRenderingContext2D, t: string): number {
  const font = ctx.font
  if (!lineNeedsNr(font, t)) return ctx.measureText(t).width
  let w = 0
  for (const r of runsOf(t)) {
    ctx.font = r.nr ? nrFont(font) : font
    w += ctx.measureText(r.text).width
  }
  ctx.font = font
  return w
}

/** ctx.fillText, with the words of add-on 0072-add198 §2 in the NR face: a right-to-left line of several runs drawn run
 *  by run from its right end (its runs are whole Arabic words, so their order is the reading order), aligned as the
 *  line would be. `raw`: the context's own fillText. */
export function fillNr(ctx: CanvasRenderingContext2D, raw: (t: string, x: number, y: number, w?: number) => void, t: string, x: number, y: number, maxWidth?: number) {
  const font = ctx.font
  if (!lineNeedsNr(font, t)) return raw(t, x, y, maxWidth)
  const runs = runsOf(t)
  if (runs.length === 1) {
    ctx.font = nrFont(font)
    raw(t, x, y, maxWidth)
    ctx.font = font
    return
  }
  if (ctx.direction !== 'rtl') return raw(t, x, y, maxWidth)
  const widths = runs.map((r) => {
    ctx.font = r.nr ? nrFont(font) : font
    return ctx.measureText(r.text).width
  })
  const total = widths.reduce((a, b) => a + b, 0)
  const align = ctx.textAlign
  // the line's right end, as the canvas would place the whole line
  const right = align === 'center' ? x + total / 2 : align === 'left' || align === 'end' ? x + total : x
  ctx.textAlign = 'right'
  let at = right
  // the line as one, for a context that records what is written (the checks' canvas, worker/test/cards-harness.ts)
  const rec = ctx as unknown as { nrLine?: { text: string; x: number; y: number; align: CanvasTextAlign; font: string; done: boolean } }
  rec.nrLine = { text: t, x, y, align, font, done: false }
  runs.forEach((r, k) => {
    ctx.font = r.nr ? nrFont(font) : font
    raw(r.text, at, y)
    at -= widths[k]
  })
  delete rec.nrLine
  ctx.font = font
  ctx.textAlign = align
}

let registered: Promise<void> | null = null
/** The NR face added to the document once (the app's own Amiri files, from this origin). */
export function loadNr(): Promise<void> {
  registered ??= (async () => {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined') return
    const faces = [
      new FontFace(NR_FAMILY, `url(${amiri400})`, { weight: '400', featureSettings: '"rlig" 0', unicodeRange: AMIRI_RANGE }),
      new FontFace(NR_FAMILY, `url(${amiri700})`, { weight: '700', featureSettings: '"rlig" 0', unicodeRange: AMIRI_RANGE }),
    ]
    await Promise.all(
      faces.map(async (f) => {
        try {
          document.fonts.add(await f.load())
        } catch {
          // not loaded: the stack's next face (Amiri itself) draws the word as before
        }
      }),
    )
  })()
  return registered
}
