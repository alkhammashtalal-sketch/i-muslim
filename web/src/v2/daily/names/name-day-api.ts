// «اسم من أسماء الله» (reply 0071 §4.2; add-ons 0071-add1, 0071-add2 §2, 0071-add5 §2, 0072-add1): the day's entry, an
// entry by its number, and the list, from the Worker (worker/src/names-day.ts), ids only, with the names file's readings
// (and the appendix notes) only when the server's switch is on. The
// app holds no copy of the readings: they reach it from the server or not at all. The texts are read by their ids.
import type { PassageResponse } from '../../../../../shared/api'
import { api } from '../../../api/base'
import { ML } from '../../../quran/api'
import { hadithPath, quranPath } from '../../../quran/route'

/** `praise`: a praise from the Quran («ثناء قرآني», al-Fatiha 2), not a dua. */
export type NameDua = { kind: 'ayah' | 'hadith'; id: string; praise?: boolean }
export type NameEntry = {
  n: number
  name: string
  ayah: string | null
  hadith: string | null
  meaningAyah: string | null
  duas: NameDua[]
  quranOnly: boolean
  tafsirOf: string | null
  /** Add-on 0072-add157 §1: the names of «القواعد المثلى» on this card, and its place among the 99 ([first, last];
   *  null for الستير and المانع, not in that list). Absent from a server before it. */
  names?: string[]
  num?: [number, number] | null
}
/** Arabic; a citation by number is written {{its words|quran:s:a}} or {{its words|hadith:id}} (add-on 0071-add5 §2). */
export type NameReadings = { meaning: string; easy: string; deep: string[] }
/** A scholar's words on the name itself (add-on 0072-add11 §2), as worker/src/names-day.ts sends them while
 *  NAMES_ENRICHED is on (the server's reviewed file, never in the app): «معنى الاسم عند العلماء» and «من أقوال السلف في الاسم», letter for
 *  letter from the old books on shamela.ws, by the rules of «من أقوال السلف» (add-on 0072-add4). `by` said it («قال» for
 *  "qala", «يُروى عن» for "yurwa"); `via` when the book's author quotes him; `author`, `book`, `ref` (the printed volume
 *  and page) and `url`; `context` names the ayah the scholar is explaining (`ayah` its id), shown against the text, and
 *  `context_required` marks the quotes whose speaker is a prophet in the ayah (their context is never left out). The
 *  server sends one to three of each, or none (then the section is absent, never filled). */
export type NameQuote = {
  text: string
  by: string
  attribution: 'qala' | 'yurwa'
  via?: string
  author: string
  book: string
  ref: string
  url: string
  context?: string
  ayah?: string
  /** The server's name for it (add-on 0072-add16 §8); `context_required` is the earlier one, read the same. */
  contextRequired?: boolean
  context_required?: boolean
  /** A second ascription with its link (add-on 0072-add16 §7: «وأصله في البخاري (4563، 4564)»), under the sayer. */
  origin?: { text: string; url: string }
}
/** A HadeethEnc hadith that explains the name (add-on 0072-add16 §4: «أنت الأول فليس قبلك شيء…» on الأول، الآخر،
 *  الظاهر): its id, and its grade and takhrij as HadeethEnc gives them. The card reads its text by the id from
 *  /api/adhkar/hadith, with its translation from HadeethEnc in the reader's language when it has one. */
export type NameHadithRef = { id: string; grade: string; attribution: string; url: string }
/** What the server adds for the luxury card (add-on 0072-add11 §2–3), each only when it has it: `meaning` (with
 *  `meaningHadith` beside it, add-on 0072-add16 §4), `salaf`, and
 *  `heart` («أثره في قلبك», the reading rewritten, Arabic; a citation by number written as in the readings). */
/** A view on a matter with more than one view (add-on 0072-add157 §2), as worker/src/names-day.ts sends it: `ruling` is
 *  its scholar's own words (a slice of `quote`), `by` said it, `via` reports it; the fatwa's number (binbaz.org.sa) or
 *  the lesson's series (binothaimeen.net), its title and link. Arabic in every interface, like the quotes. */
export type NameView = { ruling: string; by: string; by_en: string; via?: string; via_en?: string; quote: string; site: string; number?: string; id?: string; title: string; series?: string; url: string }
/** The card's matter of more than one view («الشافي»: the ruling on seeking treatment) and its views, in a fixed order. */
export type NameKhilaf = { topic: { ar: string; en: string } & Partial<Record<string, string>>; views: NameView[] }
export type NameEnriched = { meaning?: NameQuote[]; meaningHadith?: NameHadithRef; salaf?: NameQuote[]; heart?: string; khilaf?: NameKhilaf }
/** Add-on 0072-add158 §1.4: the card paired with this one (المعطي ↔ المانع), and al-Saʿdi's words that pair the two
 *  names, verbatim with his book, printed page and link: the line «يقرنهما السعدي». Sent beside the readings, only
 *  while the server's switch is on; absent from every other card. */
export type NamePair = { n: number; name: string; quote: NameQuote }
export type NameDay = { day: string; index: number; count: number; entry: NameEntry; readings?: NameReadings; quoted?: NameQuoted; pair?: NamePair } & NameEnriched
/** Add-on 0072-add157 §1.2: a card's readings rewritten from the scholars' quoted words, when the server has them for
 *  the card (worker/src/names-day.ts, data/names-quoted.json): a scholar's words (`quote`), a plain sentence beside the
 *  words it simplifies (`simple`), the name's evidence or a dua by it (`ayah`, `hadith`: ids, read from our data). */
export type QuotedItem =
  | { kind: 'quote'; quotes: NameQuote[] }
  | { kind: 'simple'; text: string; quotes: NameQuote[] }
  | { kind: 'ayah'; id: string; role: 'evidence' | 'dua' }
  | { kind: 'hadith'; id: string; role: 'evidence' | 'dua' }
export type NameQuoted = { meaning: QuotedItem[]; easy: QuotedItem[]; deep: QuotedItem[] }

/** The date in Riyadh (UTC+3, no daylight saving): the day the card turns, as the ayah and the hadith of the day. */
export const riyadhDate = (now = Date.now()) => new Date(now + 3 * 3600_000).toISOString().slice(0, 10)

async function getJson<T>(url: string): Promise<T | null> {
  const r = await fetch(url)
  // A server without the route (404) shows no card.
  if (r.status === 404) return null
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return (await r.json()) as T
}

const memo = new Map<string, Promise<unknown>>()
function once<T>(url: string): Promise<T | null> {
  let p = memo.get(url) as Promise<T | null> | undefined
  if (!p) {
    p = getJson<T>(url)
    p.catch(() => memo.delete(url))
    memo.set(url, p)
  }
  return p
}

export const getNameDay = (day: string, lang: string) => once<NameDay>(api(`/api/names/day?day=${day}&lang=${lang === 'ar' ? 'ar' : encodeURIComponent(lang)}`))

// Add-on 0072-add1: the name's own page and «كل الأسماء».
export type NameRef = { n: number; name: string; num?: [number, number] | null }
export type NameEntryDay = { index: number; count: number; entry: NameEntry; readings?: NameReadings; quoted?: NameQuoted; pair?: NamePair; prev: NameRef; next: NameRef } & NameEnriched
/** An entry of the file's appendix: not in the rotation; `note`, its «تنبيه الملحق», only while the switch is on. */
export type NameAppendix = NameRef & { note?: string }
/** `count`: the 99 names of «القواعد المثلى» (add-on 0072-add157 §1; the cards before it); `entries`: the cards. */
export type NamesList = { count: number; cards?: number; entries: NameRef[]; appendix: NameAppendix[] }

/** Entry `n` (1–99) with its neighbours in the order. */
export const getNameEntry = (n: number) => once<NameEntryDay>(api(`/api/names/entry/${n}`))
/** The cards in their order, each with its place among the 99, and the appendix. */
export const getNamesList = () => once<NamesList>(api('/api/names/list'))

/** The name's page: /today/name/<n>, or /today/name for the day's. */
export const namePath = (n?: number) => (n ? `/today/name/${n}` : '/today/name')
/** «كل الأسماء»: the one names page, at the daily tool's path. */
export const NAMES_PATH = '/today/names'
/** A card's place among the 99 names (add-on 0072-add157 §1): «٩١–٩٢» for a pair, «٩٨» for one; null for a card that
 *  carries no name of the list (الستير); its card number from a server that does not send `num`. */
export function numLabel(e: { n: number; num?: [number, number] | null }, num: (x: number) => string): string | null {
  if (e.num === null) return null
  if (!e.num) return num(e.n)
  const [a, b] = e.num
  return a === b ? num(a) : `${num(a)}–${num(b)}`
}
/** The entry a /today/name path asks for, or null for the day's. */
export function nameOfPath(path: string): number | null {
  const m = path.match(/^\/today\/name\/(\d{1,3})(?:\/share)?\/?$/)
  return m ? Number(m[1]) : null
}
/** /today/name/<n>/share (the widget's «شارك», imuslim://today/name/<n>/share; add-on 0072-add10 §1): the name's page
 *  with its share image open. */
export const nameSharePath = (n: number) => `/today/name/${n}/share`
export const isNameShare = (path: string) => /^\/today\/name\/\d{1,3}\/share\/?$/.test(path)

export type NamePart = { kind: 'ayah' | 'hadith'; id: string; label: string; tafsir: boolean }
export type PartLabels = { evidence: string; meaningAyah: string; duaQuran: string; praiseQuran: string; duaSunnah: string }

/** The quoted parts in the order of add-on 0071-add1: the evidence, the ayah for the meaning, then the duas. A text
 *  already shown is not shown twice (a dua that is the evidence itself); the tafsir goes with `tafsirOf` alone. */
export function partsOf(e: NameEntry, s: PartLabels): NamePart[] {
  const parts: NamePart[] = []
  const seen = new Set<string>()
  const add = (kind: NamePart['kind'], id: string | null, label: string) => {
    if (!id || seen.has(`${kind}:${id}`)) return
    seen.add(`${kind}:${id}`)
    parts.push({ kind, id, label, tafsir: kind === 'ayah' && id === e.tafsirOf })
  }
  add('ayah', e.ayah, s.evidence)
  add('hadith', e.hadith, s.evidence)
  add('ayah', e.meaningAyah, s.meaningAyah)
  for (const d of e.duas) add(d.kind, d.id, d.kind === 'ayah' ? (d.praise ? s.praiseQuran : s.duaQuran) : s.duaSunnah)
  return parts
}

/** A piece of a reading: its own words, and the page of the ayah or hadith it cites when it is a link. */
export type ReadingPiece = { text: string; path?: string; id?: string }
const LINK = /\{\{([^{}|]+)\|([^{}|]+)\}\}/g

/** A reading split at its links (add-on 0071-add5 §2): {{هود 57|quran:11:57}} opens /quran/11/57, {{…|hadith:6335}}
 *  opens /hadith/6335 (its grade and takhrij). An id of another form is shown as its words alone, never as a link. */
export function readingPieces(t: string): ReadingPiece[] {
  const out: ReadingPiece[] = []
  let at = 0
  for (const m of t.matchAll(LINK)) {
    if (m.index > at) out.push({ text: t.slice(at, m.index) })
    const a = m[2].match(/^quran:(\d{1,3}):(\d{1,3})$/)
    const h = m[2].match(/^hadith:(\d{1,7})$/)
    out.push(a ? { text: m[1], id: m[2], path: quranPath(Number(a[1]), Number(a[2])) } : h ? { text: m[1], id: m[2], path: hadithPath(h[1]) } : { text: m[1] })
    at = m.index + m[0].length
  }
  if (at < t.length) out.push({ text: t.slice(at) })
  return out
}

/** One ayah from D1 as the reader serves it, with Ibn Kathir when its tafsir is shown, and the meaning in the
 *  content language (command 22) outside Arabic and English. */
export function getNameAyah(id: string, content: string, withTafsir: boolean): Promise<PassageResponse | null> {
  const q = [withTafsir ? 'with=katheer' : '', ML.includes(content) ? `ml=${content}` : ''].filter(Boolean).join('&')
  return once<PassageResponse>(api(`/api/passage/${id}${q ? `?${q}` : ''}`))
}

/** The first quoted text of an entry, for the widget's first page and the share image: its evidence ayah, else the
 *  ayah for the meaning, else its hadith evidence, else its first Quranic dua. Never a dua before the evidence. */
export function firstQuoted(e: NameEntry): { kind: 'ayah' | 'hadith'; id: string } | null {
  const a = e.ayah ?? e.meaningAyah
  if (a) return { kind: 'ayah', id: a }
  if (e.hadith) return { kind: 'hadith', id: e.hadith }
  const d = e.duas.find((x) => x.kind === 'ayah')
  return d ? { kind: 'ayah', id: d.id } : null
}
