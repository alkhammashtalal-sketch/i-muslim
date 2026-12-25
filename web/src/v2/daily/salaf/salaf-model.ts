// «من أقوال السلف» (reply 0072 item 11; add-on 0072-add4): one short saying a day for everyone, from
// data/salaf-daily.json (scripts/salaf/salaf-build.mjs, from the cards reviewed in relay/w1/0072-salaf). The day's card:
// (the Riyadh day − the list's epoch, 2026-01-01) mod the list length, in the list's pre-set order, so that no two
// consecutive days share a sayer or a topic, the wrap included (§5 ب). New batches go at the end; the old order stays.
// Arabic interface only (§5 أ): no translation, no machine translation, so nothing in any other interface.
import data from '../../../../../data/salaf-daily.json'
import { riyadhDayNumber } from '../../home/daily-ayah'

export type SalafCard = {
  n: number
  day: number
  topic: string
  /** The text as shown: the source's words without the edition's diacritics, with the logged fixes (§3, §5 ج). */
  text: string
  /** The narrator's gloss inside the text (card 23), shown in a lighter ink (§3). */
  gloss?: string
  attribution: 'qala' | 'yurwa'
  sayer: string
  book: string
  book_title: string
  /** The author as known (add-on 0072-add7 §3.4), and as read after «لـ» on the card: «للإمام أحمد بن حنبل». */
  author: string
  author_by: string
  vol_page: string
  url: string
  /** add-on 0072-add157 §5: the chain as the page gives it, each narrator's grade quoted from «تقريب التهذيب» with its
   *  page, and the pages where Sahih Muslim, a collection of authentic reports or the book's author gives the same saying
   *  or the same chain (`also`), or grades it (`grade`). */
  chain?: SalafChain
  /** The text the saying itself points to, with its explanation in our sources: the ayah it explains, or HadeethEnc's
   *  hadith of the same words, by id. */
  explain?: { kind: 'hadeethenc' | 'quran' | 'quote'; id: string; what: string; by?: string; text?: string; url?: string }
}
export type SalafProof = { text: string; book: string; ref: string; url: string; who?: string; what?: string }
export type SalafChain = { isnad: string; narrators?: SalafProof[]; also?: SalafProof[]; grade?: { text: string; by: string; url: string } }

export const SALAF_CARDS = data.cards as SalafCard[]
export const SALAF_EPOCH = data.epoch

const DAY = 86_400_000
const epochDay = Math.floor(Date.parse(`${SALAF_EPOCH}T00:00:00Z`) / DAY)

/** The card is shown in the Arabic interface only (data `show_when_interface_lang`). */
export const salafShown = (lang: string): boolean => lang === data.show_when_interface_lang

/** The list position for the day at `now`, by the Riyadh date: never negative, also before the epoch. */
export function salafIndex(now = Date.now(), n = SALAF_CARDS.length): number {
  if (n <= 0) return -1
  const d = riyadhDayNumber(now) - epochDay
  return ((d % n) + n) % n
}

export const salafOfDay = (now = Date.now()): SalafCard | null => SALAF_CARDS[salafIndex(now)] ?? null

/** Outside Arabic (add-on 0072-add177 §2, Talal 15 November 20:44): the day's card among those whose saying has its
 *  meaning in the reader's language (`understood`), in the list's order, the cycle repeating over them; never one
 *  without it. Every card understood: the same card as salafOfDay. Null: none. */
export function salafOfDayIn(understood: (c: SalafCard) => boolean, now = Date.now()): SalafCard | null {
  const ok = SALAF_CARDS.filter(understood)
  return ok[salafIndex(now, ok.length)] ?? null
}

/** The Riyadh date of `now` (UTC+3): the day whose saying it is, for the share image's Hijri date. */
export const salafDay = (now = Date.now()) => new Date(now + 3 * 3600_000).toISOString().slice(0, 10)

/** What follows «يُروى عن فلان» on a saying whose chain the review found broken or missing (the Sharia review, add-on
 *  0072-add155 §4.2, Talal's words: «يُروى عن… ولا يثبت»). */
export const NOT_ESTABLISHED = '، ولا يثبت'
/** «قال فلان», or «يُروى عن فلان، ولا يثبت», as the review decided for each card (§1; 0072-add155 §4.2). */
export const salafAttribution = (c: SalafCard): string => (c.attribution === 'yurwa' ? `يُروى عن ${c.sayer}${NOT_ESTABLISHED}` : `قال ${c.sayer}`)

/** The Companions among them, and what is said after each one's name (the council's sharia critic, 25 December 2026): our words, on the
 *  page of the sayings and in its list; the cards and the widget say the name as the data has it. */
const RADIYA: Record<string, string> = {
  'أبو بكر الصديق': 'رضي الله عنه',
  'عبد الله بن مسعود': 'رضي الله عنه',
  'عوف بن مالك': 'رضي الله عنه',
  // his father too was one of them
  'عبد الله بن عمر': 'رضي الله عنهما',
}
/** Who said it, as the page of the sayings writes it: «قال عبد الله بن مسعود رضي الله عنه». */
export const salafSaidBy = (c: SalafCard): string => (RADIYA[c.sayer] ? salafAttribution(c).replace(c.sayer, `${c.sayer} ${RADIYA[c.sayer]}`) : salafAttribution(c))

/** «ج3، ص65» from the Shamela form «ج3 - ص65»; «ص99» as it is. */
export const salafVolPage = (c: SalafCard): string => c.vol_page.replace(/\s*-\s*/g, '، ')

/** The source line before the link (add-on 0072-add7 §3.4): «الزهد» للإمام أحمد بن حنبل، ص99. */
export const salafSource = (c: SalafCard): string => `«${c.book_title}» ${c.author_by}، ${salafVolPage(c)}`

/** «ثبوت الإسناد»: the first proof page of an established chain that lies inside the fixed sources, or null. */
export function salafProofUrl(c: SalafCard): string | null {
  const ch = c.chain
  if (!ch || c.attribution !== 'qala') return null
  // only a page inside the fixed sources (CLAUDE.md §2): HadeethEnc, or one of the five approved salaf books; the
  // other proof books (Sahih Muslim, «تقريب التهذيب»…) stay in the data until Talal decides to show them
  const pages = [...(ch.also ?? []).map((p) => p.url), ch.grade?.url, ...(ch.narrators ?? []).map((p) => p.url)]
  return pages.find((u) => !!u && FIXED_PROOF.test(u)) ?? null
}
const FIXED_PROOF = /^https:\/\/(hadeethenc\.com\/ar\/browse\/hadith\/\d+|shamela\.ws\/book\/(8494|10495|12031|10906|11363)\/\d+(#p\d+)?)$/

/** «التوضيح»: the in-app page of the text the saying points to (the ayah with al-Muyassar and al-Saʿdi, or the hadith
 *  with HadeethEnc's explanation and its human translations), or null. */
export function salafExplainPath(c: SalafCard): string | null {
  const e = c.explain
  if (!e) return null
  if (e.kind === 'hadeethenc' && /^\d{1,6}$/.test(e.id)) return `/hadith/${e.id}`
  const m = e.kind === 'quran' ? e.id.match(/^quran:(\d{1,3}):(\d{1,3})$/) : null
  return m ? `/quran/${m[1]}/${m[2]}` : null
}

/** «التوضيح» quoted on the card itself: the book's author explaining the saying on the same page (Ibn Rajab), or the
 *  sayer's own words going on, as they are, with their page; or null. */
export function salafExplainQuote(c: SalafCard): { by: string; text: string; url: string } | null {
  const e = c.explain
  return e?.kind === 'quote' && e.by && e.text && e.url ? { by: e.by, text: e.text, url: e.url } : null
}

/** The text in its parts: the gloss apart, so it takes the lighter ink; the parts joined are the text exactly. */
export function salafParts(c: SalafCard): { text: string; gloss: boolean }[] {
  const at = c.gloss ? c.text.indexOf(c.gloss) : -1
  if (!c.gloss || at < 0) return [{ text: c.text, gloss: false }]
  return [
    { text: c.text.slice(0, at), gloss: false },
    { text: c.gloss, gloss: true },
    { text: c.text.slice(at + c.gloss.length), gloss: false },
  ].filter((p) => p.text)
}
