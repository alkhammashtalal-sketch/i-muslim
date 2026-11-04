// The letter-for-letter check of a QCF V2 page (add-on 0072-add71 §2, add65 §4): Quran Foundation's words of a Mushaf
// page, each with its glyph code (code_v2) and its text (text_uthmani, text_qpc_hafs), set against the King Fahd
// Complex's own Uthmanic words of the same ayat (web/src/quran/uthmani.ts). A page is drawn in its QCF font only when
// every word on it matches the Complex's word at the same place exactly, code point for code point, with no
// normalisation; one word off and the whole page keeps the Complex's text (the current behaviour). Pure: used by the
// page view (web/src/quran/qcf.ts) and by the report (scripts/qf/qcf-match-report.mjs).

/** One word of a page as /api/qf/page/:n gives it: sura, ayah, position in the ayah (1-based), char type, glyph code,
 *  line, and QF's two texts of the word. */
export type QcfWord = { s: number; a: number; p: number; t: string; c: string; l: number; u: string | null; q: string | null }
export type PageMatch = { ok: boolean; words: number; matched: number; ayat: string[]; mismatches: { key: string; p: number; qf: string | null; complex: string | null }[] }

/** The Complex's words of an ayah, or null when its file does not have it. */
export type ComplexWords = (sura: number, aya: number) => string[] | null

export function matchPage(words: QcfWord[], complex: ComplexWords): PageMatch {
  const mismatches: PageMatch['mismatches'] = []
  const ayat = new Set<string>()
  let n = 0
  let matched = 0
  // Only Quran words are compared and drawn from QF; the ayah-end marker is the app's own (its number and tap). Any
  // other kind of row (a pause, sajdah or quarter mark of its own) would be drawn unchecked: the page fails.
  for (const w of words) if (w.t !== 'word' && w.t !== 'end') mismatches.push({ key: `${w.s}:${w.a}`, p: w.p, qf: w.t, complex: null })
  const own = words.filter((w) => w.t === 'word')
  for (const w of own) {
    n++
    const key = `${w.s}:${w.a}`
    ayat.add(key)
    const cw = complex(w.s, w.a)?.[w.p - 1] ?? null
    if (cw !== null && (cw === w.q || cw === w.u)) matched++
    else mismatches.push({ key, p: w.p, qf: w.q ?? w.u, complex: cw })
  }
  // Every word of each ayah that is wholly on this page must be here, none missing in between.
  const byAyah = new Map<string, number[]>()
  for (const w of own) byAyah.set(`${w.s}:${w.a}`, [...(byAyah.get(`${w.s}:${w.a}`) ?? []), w.p])
  for (const [key, ps] of byAyah) {
    const sorted = [...ps].sort((x, y) => x - y)
    for (let i = 1; i < sorted.length; i++) if (sorted[i] !== sorted[i - 1] + 1) mismatches.push({ key, p: sorted[i - 1] + 1, qf: null, complex: 'gap' })
    const [s, a] = key.split(':').map(Number)
    const all = complex(s, a)
    const hasEnd = words.some((w) => w.s === s && w.a === a && w.t === 'end')
    // An ayah that ends on this page ends with the Complex's last word; one that starts here starts with its first.
    if (all && hasEnd && sorted.at(-1) !== all.length) mismatches.push({ key, p: sorted.at(-1)!, qf: null, complex: `ends at ${all.length}` })
  }
  return { ok: n > 0 && mismatches.length === 0, words: n, matched, ayat: [...ayat], mismatches }
}

/** The whole sura, over all its pages (what «صفحة» draws: all of a sura's pages in QCF, or none): every ayah from 1
 *  to `count` present, each of its words exactly once at its position with the Complex's text, one end each, nothing
 *  of another kind, and nothing outside the sura's ayat. A page split, a missing ayah or a missing first word fails. */
export function matchSura(words: QcfWord[], sura: number, count: number, complex: ComplexWords): { ok: boolean; problems: string[] } {
  const problems: string[] = []
  const mine = words.filter((w) => w.s === sura)
  const byAyah = new Map<number, QcfWord[]>()
  for (const w of mine) {
    if (w.t !== 'word' && w.t !== 'end') problems.push(`${sura}:${w.a} kind ${w.t}`)
    if (!(w.a >= 1 && w.a <= count)) problems.push(`${sura}:${w.a} outside the sura`)
    byAyah.set(w.a, [...(byAyah.get(w.a) ?? []), w])
  }
  for (let a = 1; a <= count; a++) {
    const cw = complex(sura, a)
    const ws = byAyah.get(a) ?? []
    const ps = ws.filter((w) => w.t === 'word').sort((x, y) => x.p - y.p)
    if (!cw) {
      problems.push(`${sura}:${a} not in the Complex's file`)
      continue
    }
    if (ps.length !== cw.length || ps.some((w, i) => w.p !== i + 1)) problems.push(`${sura}:${a} ${ps.length} words at ${ps.map((w) => w.p).join(',')}, the Complex has ${cw.length}`)
    for (const w of ps) if (cw[w.p - 1] !== w.q && cw[w.p - 1] !== w.u) problems.push(`${sura}:${a}:${w.p} «${w.q ?? w.u}» ≠ «${cw[w.p - 1]}»`)
    if (ws.filter((w) => w.t === 'end').length !== 1) problems.push(`${sura}:${a} without one end`)
    if (problems.length > 5) break
  }
  return { ok: mine.length > 0 && problems.length === 0, problems }
}

/** The open tanween as Quran Foundation encodes it (U+065E, U+0657, U+0656) in the King Fahd Complex's own code points
 *  (U+08F1, U+08F0, U+08F2): the same mark encoded twice, unified before the comparison by the coordinator's decision
 *  (add-on 0072-add123 §1; the mapping of scripts/ingest/qul-tajweed.mjs «open-tanween-forms»). Nothing else is
 *  unified: any other difference still fails the page. Used for the comparison only; what is drawn is the glyph code. */
const OPEN_TANWEEN: Record<string, string> = { '\u065E': '\u08F1', '\u0657': '\u08F0', '\u0656': '\u08F2' }
export const unifyTanween = (t: string | null) => (t === null ? null : t.replace(/[\u065E\u0657\u0656]/g, (c) => OPEN_TANWEEN[c]))
export const unifyWords = (ws: QcfWord[]): QcfWord[] => ws.map((w) => ({ ...w, q: unifyTanween(w.q), u: unifyTanween(w.u) }))

/** The lines of a page for one sura: line number → that sura's words on it, in order. */
export function linesOf(words: QcfWord[], sura: number): { line: number; words: QcfWord[] }[] {
  const lines = new Map<number, QcfWord[]>()
  for (const w of words) if (w.s === sura) lines.set(w.l, [...(lines.get(w.l) ?? []), w])
  return [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([line, ws]) => ({ line, words: ws }))
}
