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
  // Only Quran words are compared and drawn from QF; the ayah-end marker is the app's own (its number and tap).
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

/** The lines of a page for one sura: line number → that sura's words on it, in order. */
export function linesOf(words: QcfWord[], sura: number): { line: number; words: QcfWord[] }[] {
  const lines = new Map<number, QcfWord[]>()
  for (const w of words) if (w.s === sura) lines.set(w.l, [...(lines.get(w.l) ?? []), w])
  return [...lines.entries()].sort((a, b) => a[0] - b[0]).map(([line, ws]) => ({ line, words: ws }))
}
