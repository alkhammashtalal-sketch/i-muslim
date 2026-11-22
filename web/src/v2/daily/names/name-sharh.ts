// The Beautiful Names' full explanation outside Arabic (add-on 0072-add178 §3.4, decision 39): under each scholar's quote and
// plain sentence of the card (the three parts of data/names-quoted.json), its translation in the reader's language, from
// data/names-sharh/<lang>.json (scripts/names/sharh-build.mjs), which holds only the items an independent review passed,
// method 2 (marked «ترجمة آلية», the Arabic stays above it) with every ayah and hadith run of it in its human translation
// (between « », its translator named) or kept Arabic, with HadeethEnc's English beside where the language has no human
// text of the hadith (decision 135 (ب)). Each language is its own chunk, read when it is the reader's, as name-i18n.ts's
// files are; Arabic reads nothing; an item with no entry keeps today's display (the Arabic alone). The model is pure, so
// the unit tests read what the screens show (worker/test/names-sharh-web-0072-add178.test.ts).
import index from '../../../../../data/names-sharh/index.json'

export type SharhQuote = {
  kind: 'human' | 'arabic'
  text: string
  /** `quran:S:A`, `hadith:N` */
  source: string
  translator?: string
  /** HadeethEnc's English translation of a kept Arabic hadith run (decision 135 (ب)). */
  en?: { text: string; source: string; translator?: string }
}
/** `human`: the text is a human translator's, taken as it is from QuranEnc's al-Sa'di (1.3.1), not ours: no «ترجمة آلية». */
export type SharhUnit = { tr: string; quotes?: SharhQuote[]; human?: true }
export type SharhItem = SharhUnit & { basis?: SharhUnit }
export type NamesSharhFile = {
  lang: string
  tag: string
  label: string
  /** The scholars' and the books' names (as the card writes them in Arabic) in the language. */
  sources: Record<string, string>
  names: Record<string, { complete: boolean; items: Record<string, SharhItem> }>
}
export type SharhPiece = { text: string } | { quote: SharhQuote }

const RTL = new Set(['ur', 'fa', 'ps', 'ku'])
export const sharhDir = (lang: string) => (RTL.has(lang) ? 'rtl' : 'ltr')

/** The reviewed item for a card's `<part>.<i>` (the position in that part of the quoted readings), or null. */
export function sharhOf(file: NamesSharhFile | null | undefined, lang: string, n: number, part: string, i: number): SharhItem | null {
  if (lang === 'ar' || !file || file.lang !== lang) return null
  const it = file.names[String(n)]?.items[`${part}.${i}`]
  return it && typeof it.tr === 'string' && it.tr.trim() ? it : null
}

/** The translation cut at its « » quotes: the words around them are ours, each quote stands as the data says it (found by
 *  its words, so their order in the sentence is the sentence's own). */
export function sharhPieces(u: SharhUnit): SharhPiece[] {
  // Each quote by its own «text», not by the first » after a «: a human translation may hold « » of its own (QuranEnc's
  // French 36:82, «… de dire : « Sois ! » et celle-ci s’accomplit», fr 33 deep.3). The longest first, so a quote inside
  // another's words is not taken for it; then in the sentence's order.
  const found: { at: number; end: number; q: SharhQuote }[] = []
  for (const q of [...(u.quotes ?? [])].sort((a, b) => b.text.length - a.text.length)) {
    const s = `«${q.text}»`
    let at = u.tr.indexOf(s)
    while (at >= 0 && found.some((f) => at < f.end && f.at < at + s.length)) at = u.tr.indexOf(s, at + 1)
    if (at >= 0) found.push({ at, end: at + s.length, q })
  }
  found.sort((a, b) => a.at - b.at)
  const out: SharhPiece[] = []
  let at = 0
  for (const f of found) {
    if (f.at > at) out.push({ text: u.tr.slice(at, f.at) })
    out.push({ quote: f.q })
    at = f.end
  }
  if (at < u.tr.length) out.push({ text: u.tr.slice(at) })
  return out
}

/** The scholar's and the book's names in the language, for the line under an item (what the file has; else none). */
export function sharhSource(file: NamesSharhFile | null | undefined, q: { author?: string; by?: string; book?: string }): string {
  const s = file?.sources ?? {}
  return [s[q.author ?? ''] ?? s[q.by ?? ''], s[q.book ?? '']].filter(Boolean).join(' · ')
}

const FILES = import.meta.glob<NamesSharhFile>('../../../../../data/names-sharh/[a-z][a-z].json', { import: 'default' })
const fileOf = (lang: string) => FILES[`../../../../../data/names-sharh/${lang}.json`]

/** The languages with anything to show (a few bytes, read at once). */
export const NAMES_SHARH_LANGS: ReadonlySet<string> = new Set(Object.keys(index.langs))

const LOADED = new Map<string, NamesSharhFile | null>()
const PENDING = new Map<string, Promise<NamesSharhFile | null>>()

/** The language's file once (null: Arabic, or nothing reviewed in it yet). */
export function loadNamesSharh(lang: string): Promise<NamesSharhFile | null> {
  if (LOADED.has(lang)) return Promise.resolve(LOADED.get(lang)!)
  const f = lang === 'ar' || !NAMES_SHARH_LANGS.has(lang) ? undefined : fileOf(lang)
  if (!f) {
    LOADED.set(lang, null)
    return Promise.resolve(null)
  }
  let p = PENDING.get(lang)
  if (!p) {
    p = f().then(
      (v) => (LOADED.set(lang, v), PENDING.delete(lang), v),
      // the chunk could not be read: the Arabic alone this time, and the next opening tries again
      () => (PENDING.delete(lang), null),
    )
    PENDING.set(lang, p)
  }
  return p
}
export const peekNamesSharh = (lang: string): NamesSharhFile | null => LOADED.get(lang) ?? null
/** Whether the language's file is known (read, or none to read): before that, nothing is said about a missing item. */
export const namesSharhKnown = (lang: string): boolean => lang === 'ar' || !NAMES_SHARH_LANGS.has(lang) || LOADED.has(lang)
