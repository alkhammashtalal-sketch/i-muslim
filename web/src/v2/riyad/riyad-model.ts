// «رياض الصالحين» as a book in the library (Talal 1 Dec 10:33, decision 420): the shape of its files and the pure rules
// the screen, the cards and the tests share, apart from React. The files are built outside git
// (data/processed/riyad-book/riyad-book-<lang>.json; scripts/ingest/riyad-book-build.py and riyad-book-langs.py):
//   ar    IslamHouse's Arabic edition (item 111275): the books, the chapters with their opening ayat and an-Nawawi's
//         words, and the 1,896 hadiths by the edition's numbers, an-Nawawi's text alone (the editor's footnotes, takhrij
//         and comments are left out: Talal 1 Dec 15:32), with the HadeethEnc ids whose Arabic is that hadith and that
//         row's grade and attribution as the hadith's takhrij;
//   <xx>  a language's Riyad al-Salihin on IslamHouse, a human translation: each hadith's text verbatim, by the
//         edition's number, where the text proves it is the same hadith.

export type RiyadHadith = {
  n: number
  bab: number
  /** an-Nawawi's text as the edition prints it: the hadith, his grading and attribution, his notes after it */
  text: string
  /** in al-Bukhari's Sahih, Muslim's, or both: by an-Nawawi's own words at its end («متفق عليه», «رواه البخاري»,
   *  «رواه مسلم»), or by HadeethEnc's attribution of the same hadith; never by the editor's takhrij */
  sahihayn?: 'both' | 'bukhari' | 'muslim'
  /** weak by HadeethEnc's grade of the same hadith (CLAUDE.md §3.10: shown with its badge, never an answer, never the day's) */
  weak?: boolean
  /** HadeethEnc's grade and attribution of the same hadith, letter for letter (the book's takhrij line; none without a match) */
  grade?: string
  attribution?: string
  /** HadeethEnc's ids whose Arabic is this hadith */
  he?: string[]
}
export type RiyadBab = { n: number; title: string; sub?: string[]; intro?: string[]; hadiths: number[]; kitab: number; printed?: number | null }
export type RiyadKitab = { n: number; title: string | null; babs: number[] }
export type RiyadSource = { item: number; url: string; title: string; by?: string | null; author?: string; editor?: string; file?: string; fileUrl?: string; version?: string }
export type RiyadArabic = { lang: 'ar'; source: RiyadSource; intro: string[]; kitabs: RiyadKitab[]; babs: RiyadBab[]; hadiths: Record<string, RiyadHadith> }
export type RiyadLang = { lang: string; source: RiyadSource; rows: Record<string, string> }

/** The library's entry point (the coordinator's library lists the book by this path). */
export const RIYAD_PATH = '/today/riyad'
export const riyadBabPath = (bab: number) => `${RIYAD_PATH}/${bab}`
export const riyadHadithPath = (bab: number, n: number) => `${RIYAD_PATH}/${bab}/${n}`

/** /today/riyad → the index; /today/riyad/<bab> → that chapter; /today/riyad/<bab>/<n> → the chapter at hadith n. */
export function riyadOfPath(path: string): { bab: number | null; n: number | null } {
  const m = path.match(/^\/today\/riyad(?:\/(\d{1,3})(?:\/(\d{1,4}))?)?\/?$/)
  if (!m) return { bab: null, n: null }
  const bab = m[1] ? Number(m[1]) : null
  return { bab: bab && bab >= 1 && bab <= 372 ? bab : null, n: m[2] ? Number(m[2]) : null }
}

/** A translated row for hadith n: the reader's language's book, else (Talal 1 Dec 02:37: «اللي ما له ترجمة خليه
 *  بالإنجليزي مبدئيا») the English book's, marked as English; none when neither book has it. */
export function rowFor(n: number, own: RiyadLang | null, en: RiyadLang | null): { text: string; file: RiyadLang; fallback: boolean } | null {
  const k = String(n)
  if (own?.rows[k]) return { text: own.rows[k], file: own, fallback: false }
  if (en && en !== own && en.rows[k]) return { text: en.rows[k], file: en, fallback: true }
  return null
}

/** The credit line of a translated book: its own title, its translator where IslamHouse names one, and IslamHouse. */
export const riyadCredit = (s: RiyadSource) => [s.title, s.by, 'IslamHouse'].filter(Boolean).join(' · ')

/** The hadith's own words without an-Nawawi's notes after it (its first paragraph): what a card and a passage hold. */
export const firstPara = (h: Pick<RiyadHadith, 'text'>) => h.text.split('\n')[0]

/** Whether a hadith may be the day's (CLAUDE.md §3.10: only the agreed-upon and what al-Bukhari or Muslim narrated),
 *  by an-Nawawi's words or HadeethEnc's attribution; never a weak one; never a long one (the card holds a short text). */
export const dayEligible = (h: RiyadHadith, max = 600) => !h.weak && !!h.sahihayn && firstPara(h).length <= max

const DAY = 86_400_000
/** «حديث اليوم من رياض الصالحين» (behind RIYAD_DAY): its own list and its own count of days, so the app's hadith of the
 *  day (worker/src/hadith.ts, day-bundle.ts) keeps its schedule untouched. The list is the eligible hadiths in the
 *  book's order; day d (days since 1970-01-01 by the Riyadh date) takes the list's item d mod its length. */
export function riyadDayPick(book: Pick<RiyadArabic, 'hadiths'>, riyadhDay: string): RiyadHadith | null {
  const list = Object.values(book.hadiths)
    .filter((h) => dayEligible(h))
    .sort((a, b) => a.n - b.n)
  if (!list.length) return null
  const d = Math.floor(Date.parse(`${riyadhDay}T00:00:00Z`) / DAY)
  return list[((d % list.length) + list.length) % list.length]
}

/** RIYAD_DAY: the day's card at the top of the book, off until the coordinator turns it on (decision 420 §4). A device
 *  preview opens it with «?riyadDay=1» in the address (nothing stored). */
export const RIYAD_DAY = false
export const riyadDayOn = (search: string) => RIYAD_DAY || new URLSearchParams(search).get('riyadDay') === '1'
