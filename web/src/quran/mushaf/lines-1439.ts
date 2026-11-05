// The 1439 print's lines (add-on 0072-add144 §1, Talal 5 Nov 2026), pure. Quran Foundation's `line_number` for the
// V2/V4 codes does not follow the printed 1439 (standard39-2.pdf): in 573 lines of 362 pages it puts an ayah's end mark
// at the start of the next line, which the print never does. The lines here are QUL's «KFGQPC V4 layout (1441H
// print)», checked line by line against the print, with the two lines where the print differs from QUL taken from the
// print (lines-1439.json, built by scripts/qf/lines-1439.mjs; relay/w1/0072-review-queue/reader-build/lines-1439/
// README.md). Only each drawn word's line changes: its glyphs, its order, its numbering and its match with the
// Complex's text (qcf-match.ts checkPrintPage, done before) stay as they were. A page whose words do not fit its entry
// glyph for glyph is not laid out (null), and the reader shows the Complex's text for it, as for any page it cannot
// vouch for.
import type { QcfWord } from '../qcf-match'
import table from './lines-1439.json'

const glyphs = (c: string) => [...c].filter((ch) => ch.trim() !== '')
const order = (x: QcfWord, y: QcfWord) => x.s - y.s || x.a - y.a || x.p - y.p

/** The page's entry (one per line; see lines-1439.json), or null. */
export const lineSpec = (page: number): string | null => (table.pages as string[])[page - 1] ?? null

type Start = { line: number; s: number; a: number; p: number; o: number; n: number }
function starts(spec: string): Start[] | null {
  const out: Start[] = []
  const parts = spec.split(' ')
  for (let k = 0; k < parts.length; k++) {
    const x = parts[k]
    if (x === 'h' || x === 'b' || x === '-') continue
    const m = x.match(/^(\d+):(\d+):(\d+)(?:\+(\d+))?\/(\d+)$/)
    if (!m) return null
    out.push({ line: k + 1, s: +m[1], a: +m[2], p: +m[3], o: m[4] ? +m[4] : 0, n: +m[5] })
  }
  return out
}

/** The line of each of the page's glyphs, in reading order, from QF's own words (the entry names QF's word and glyph
 *  that starts each line, and how many glyphs the line holds); null when they do not fit. */
export function glyphLines(qf: QcfWord[], spec: string): { g: string; l: number }[] | null {
  const lines = starts(spec)
  if (!lines || !lines.length) return null
  const ordered = qf.slice().sort(order)
  const flat = ordered.flatMap((w) => glyphs(w.c).map((g, o) => ({ w, o, g })))
  const out: { g: string; l: number }[] = []
  for (const L of lines) {
    const f = flat[out.length]
    if (!f || f.w.s !== L.s || f.w.a !== L.a || f.w.p !== L.p || f.o !== L.o || out.length + L.n > flat.length) return null
    for (let k = 0; k < L.n; k++) out.push({ g: flat[out.length].g, l: L.line })
  }
  return out.length === flat.length ? out : null
}

/**
 * The drawn words (checkPrintPage's `draw`: QF's glyphs, numbered as the Complex numbers its words) on the print's
 * lines. `qf`: the page's words as QF gives them, which the entry's starts name. The drawn glyphs, in order, must be
 * QF's glyphs, in order. A drawn word whose glyphs the print puts on two lines (one glyph per word after an accepted
 * 'split' never is) is drawn as the part of its glyphs on each line, both the same word. Null when anything does not fit.
 */
export function relayout(page: number, qf: QcfWord[], draw: QcfWord[] = qf, spec: string | null = lineSpec(page)): QcfWord[] | null {
  if (!spec) return null
  const at = glyphLines(qf, spec)
  if (!at) return null
  const out: QcfWord[] = []
  let k = 0
  for (const w of draw.slice().sort(order)) {
    const g = glyphs(w.c)
    if (!g.length || k + g.length > at.length) return null
    let from = 0
    for (let j = 0; j < g.length; j++) {
      if (at[k + j].g !== g[j]) return null
      const last = j + 1 === g.length || at[k + j + 1].l !== at[k + j].l
      if (!last) continue
      // The whole word as drawn, or (split by the print's line end) the part of its glyphs on this line.
      out.push(from === 0 && j + 1 === g.length ? { ...w, l: at[k + j].l } : { ...w, c: g.slice(from, j + 1).join(''), l: at[k + j].l })
      from = j + 1
    }
    k += g.length
  }
  return k === at.length ? out : null
}
