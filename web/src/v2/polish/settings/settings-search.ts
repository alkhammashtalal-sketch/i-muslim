// The search in «الإعدادات» (relay/w1/topics/settings-premium.md B21, «الخاصية الجديدة: بحث في الإعدادات»): local only,
// nothing leaves the phone. It reads each row's title, value and line under it, the cards' titles, the designs' names
// and the icons' names, all as the page shows them in the reader's language.
//   - Arabic folded both sides (`fold`): no diacritics or tatweel, every hamza form one letter («أ إ آ ٱ» → «ا», «ؤ» → «و»,
//     «ئ» → «ي»), «ى» → «ي», ta marbuta as ha («ة» → «ه»), and the Persian and Urdu letters with their Arabic twins (ک ی ہ ۃ
//     ھ ے ۀ); Latin accents dropped, case ignored and Turkish «ı» as «i»; the Arabic-Indic and Persian digits as ASCII; the
//     joiners of Persian gone, and the soft hyphens of the long names («Die marokka·nische Rete»). Every other script as it is.
//   - `marks` maps the folded match back onto the text as written, so the gold highlight covers the letters with their
//     diacritics.
// Pure, so worker/test/settings-premium-140.test.ts reads it without a page.

/** One searchable row: what it shows, and what a tap does (`act`), the very function its own row calls. */
export type SearchRow = {
  key: string
  /** the group's name, shown above the result */
  group: string
  title: string
  sub?: string
  value?: string
  /** names that find the row without being shown on it (the designs' names on «مظهر يومك») */
  words?: string[]
}

/** The ranges [start, end) of the text as written that match. */
export type Ranges = [number, number][]
export type Hit<R extends SearchRow = SearchRow> = { row: R; title: Ranges; sub: Ranges; value: Ranges; word?: string }

const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۜ۟-۪ۨ-ۭـ]/
const LATIN_MARKS = /[̀-ͯ]/
const JOINERS = /[\u00ad​-‏⁦-⁩؜]/
const MAP: Record<string, string> = {
  'أ': 'ا',
  'إ': 'ا',
  'آ': 'ا',
  'ٱ': 'ا',
  'ٲ': 'ا',
  'ٳ': 'ا',
  'ؤ': 'و',
  'ئ': 'ي',
  'ى': 'ي',
  'ی': 'ي',
  'ې': 'ي',
  'ة': 'ه',
  'ۃ': 'ه',
  'ہ': 'ه',
  'ە': 'ه',
  'ک': 'ك',
  'ڪ': 'ك',
  'ء': '',
  // Urdu's do-chashmi he, bari ye and he with hamza (independent review of B21's search)
  'ھ': 'ه',
  'ے': 'ي',
  'ۀ': 'ه',
  // Turkish dotless i: «ı» finds «i» as «İ» does
  'ı': 'i',
}
// the Arabic-Indic (٠–٩), Persian (۰–۹), Bengali (০–৯) and Devanagari (०–९) digits as the ASCII ones: «١٠» finds «10»,
// «۱۰» and «১০»
for (let d = 0; d < 10; d++) for (const zero of [0x660, 0x6f0, 0x9e6, 0x966]) MAP[String.fromCharCode(zero + d)] = String(d)

/** One written character folded: '' when it is a mark the search ignores. */
function foldChar(ch: string): string {
  if (ARABIC_MARKS.test(ch) || JOINERS.test(ch)) return ''
  if (ch in MAP) return MAP[ch]
  let out = ''
  for (const c of ch.normalize('NFD')) {
    if (LATIN_MARKS.test(c)) continue
    out += c
  }
  return out.normalize('NFC').toLocaleLowerCase('en').replace(/̇/g, '')
}

/** The text folded, and for each folded character the index in the text as written it came from. */
export function foldMap(text: string): { folded: string; at: number[] } {
  let folded = ''
  const at: number[] = []
  let i = 0
  for (const ch of text) {
    const f = foldChar(ch)
    for (let k = 0; k < f.length; k++) at.push(i)
    folded += f
    i += ch.length
  }
  return { folded, at }
}

/** The text as the search compares it. */
export const fold = (text: string) => foldMap(text).folded.replace(/\s+/g, ' ').trim()

/** Where the folded query falls in the text, as ranges of the text as written (its diacritics with it). */
export function marks(text: string, query: string): Ranges {
  const q = fold(query)
  if (!q || !text) return []
  const { folded, at } = foldMap(text)
  const out: Ranges = []
  let from = 0
  for (;;) {
    const k = folded.indexOf(q, from)
    if (k < 0) break
    const start = at[k]
    const lastSrc = at[k + q.length - 1]
    // the end: past the last matched letter and the marks written on it
    let end = lastSrc + 1
    while (end < text.length && foldChar(text[end]) === '') end++
    out.push([start, end])
    from = k + q.length
  }
  return out
}

/** The rows the query finds, in their order, with the ranges to highlight. A row found only by one of its `words`
 *  names that word, to be shown with the row. */
export function searchRows<R extends SearchRow>(rows: R[], query: string): Hit<R>[] {
  const q = fold(query)
  if (!q) return []
  const out: Hit<R>[] = []
  for (const row of rows) {
    const title = marks(row.title, q)
    const sub = row.sub ? marks(row.sub, q) : []
    const value = row.value ? marks(row.value, q) : []
    const word = title.length || sub.length || value.length ? undefined : row.words?.find((w) => fold(w).includes(q))
    if (title.length || sub.length || value.length || word) out.push({ row, title, sub, value, word })
  }
  return out
}

/** The text cut into plain and matched pieces, for the gold highlight. */
export function pieces(text: string, ranges: Ranges): { text: string; hit: boolean }[] {
  const out: { text: string; hit: boolean }[] = []
  let i = 0
  for (const [s, e] of ranges) {
    if (s > i) out.push({ text: text.slice(i, s), hit: false })
    out.push({ text: text.slice(s, e), hit: true })
    i = e
  }
  if (i < text.length) out.push({ text: text.slice(i), hit: false })
  return out
}
