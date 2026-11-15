// «معناه» (item A2 of 1.3; decisions-1.3 #82): HadeethEnc's Arabic explanation and benefits translated by method 2
// (CLAUDE.md §1, rule 2) and passed by an independent review, as scripts/translate/publish-sharh-m2.mjs writes them
// (web/public/sharh/<lang>/<hadith>.json). Pure, so the unit tests read what the page shows
// (worker/test/sharh-publish-1.3.test.ts). The hadith's own words inside the explanation stay Arabic: `arabic` gives,
// per sentence, the [start, end) of each part kept in Arabic, which the page sets in Naskh, right to left, in the line.

export type SharhKept = { ar: string; why: string }
export type SharhRow = { id: string; sentences: string[]; breaks: number[]; keptMore: SharhKept[]; arabic: [number, number][][] }
export type SharhFile = {
  hadith: string
  lang: string
  label: 'ترجمة آلية'
  mark: 'machine'
  source: { name: 'HadeethEnc'; version: string | null; url: string }
  reviewed_at: string
  reviewer: string
  rows: { sharh?: SharhRow; benefits?: SharhRow }
}
/** A piece of a paragraph: our words, or a part kept in Arabic. */
export type SharhPiece = { text: string; ar: boolean }

const isRow = (r: unknown): r is SharhRow => {
  const x = r as SharhRow
  if (!x || !Array.isArray(x.sentences) || !x.sentences.length || !x.sentences.every((s) => typeof s === 'string')) return false
  if (!Array.isArray(x.breaks) || x.breaks[0] !== 0 || !x.breaks.every((b, i) => Number.isInteger(b) && b >= 0 && b < x.sentences.length && (i === 0 || b > x.breaks[i - 1]))) return false
  if (!Array.isArray(x.arabic) || x.arabic.length !== x.sentences.length) return false
  return x.arabic.every((spans, i) => {
    let end = 0
    return Array.isArray(spans) && spans.every((p) => Array.isArray(p) && Number.isInteger(p[0]) && Number.isInteger(p[1]) && p[0] >= end && p[1] > p[0] && p[1] <= x.sentences[i].length && ((end = p[1]), true))
  })
}

/** The file as read, or null when it is not one of ours (wrong shape, wrong hadith or language, not marked machine). */
export function readSharhFile(j: unknown, hadith: string, lang: string): SharhFile | null {
  const f = j as SharhFile
  if (!f || f.hadith !== hadith || f.lang !== lang || f.mark !== 'machine' || f.label !== 'ترجمة آلية') return null
  if (f.source?.name !== 'HadeethEnc' || typeof f.source.url !== 'string' || !/^https:\/\/hadeethenc\.com\//.test(f.source.url)) return null
  const rows: SharhFile['rows'] = {}
  if (isRow(f.rows?.sharh)) rows.sharh = f.rows.sharh
  if (isRow(f.rows?.benefits)) rows.benefits = f.rows.benefits
  return rows.sharh || rows.benefits ? { ...f, rows } : null
}

/** One sentence as its pieces: our words, and the parts kept in Arabic. */
export function sentencePieces(s: string, spans: [number, number][]): SharhPiece[] {
  const out: SharhPiece[] = []
  let at = 0
  for (const [a, b] of spans) {
    if (a > at) out.push({ text: s.slice(at, a), ar: false })
    out.push({ text: s.slice(a, b), ar: true })
    at = b
  }
  if (at < s.length) out.push({ text: s.slice(at), ar: false })
  return out
}

/** The paragraphs of the explanation (or the benefits, one each), from `breaks`: each its sentences' pieces, the
 *  sentences joined by a space. */
export function sharhParagraphs(row: SharhRow): SharhPiece[][] {
  return row.breaks.map((start, k) => {
    const end = row.breaks[k + 1] ?? row.sentences.length
    const out: SharhPiece[] = []
    for (let i = start; i < end; i++) {
      if (i > start) out.push({ text: ' ', ar: false })
      out.push(...sentencePieces(row.sentences[i], row.arabic[i]))
    }
    return out
  })
}

/** The reviewed translation shown under an Arabic field on the page: only where the page shows HadeethEnc's Arabic
 *  explanation (the reader's language has no human one), never in Arabic. */
export const sharhShown = (content: string, arabicShown: boolean, file: SharhFile | null, field: 'sharh' | 'benefits'): SharhRow | null =>
  content !== 'ar' && arabicShown && file?.lang === content ? (file.rows[field] ?? null) : null
