// «الحديث القدسي لليوم» (add-ons 0072-add217, 0072-add218; decision 231): one hadith a day from «الصحيح المسند من
// الأحاديث القدسية» لمصطفى العدوي (source ج, shamela.ws/book/9230), in the book's own order and numbering 1…M.
//   GET /api/qudsi/today?lang=xx → { day, m, n, item, he } | { day, m, n: null, item: null, he: null }
// `item` is the book's row as stored (migration 0022), shown without the book (add-on 0072-add225 §1, decision 251(أ):
// no book name, author, Shamela link, chapter heading or footnote anywhere in the app): the text, the grade as written,
// the takhrij in words where the key holds it (qudsi-text.ts), the narrator line the folded card shows, and what the
// entry adds. The printed page and the Shamela link stay in D1 for our own checks and are never sent. `he` is HadeethEnc's row of the same hadith, where the review
// matched one (data/qudsi-review.json): its Arabic row (the explanation) and, outside Arabic, its row in the reader's
// language, the human translation (never a machine translation of the hadith, CLAUDE.md §4).
// The day: in Arabic every number in turn, (the Riyadh day − epoch) mod M + 1, back to 1 after M. In another language
// (add-on 0072-add177 §2, the standing rule for a hadith with no human translation) the numbers the reader can
// understand in it (config/qudsi-day.json `langs`), in order, the cycle repeating over them; the number shown stays the
// book's own. Reads: the row by its primary key, then HadeethEnc's rows by theirs (CLAUDE.md §12).
import cfg from './config/qudsi-day.json'
import { dayIndex, getHadith, langOf, type Hadith } from './hadith'
import type { Env } from './index'
import { riyadhDay } from './lib/keys'
import { json } from './reader'
import { narratorLine, qudsiTakhrij, takhrijSaid } from './qudsi-text'

export type QudsiMore = { text: string; takhrij?: string; grade?: string }
/** `takhrij` in words where the key holds it («متفق عليه»), else as the book writes it; `narrator`: the text's opening
 *  up to its narrator («عَنْ أَبِي هُرَيْرَةَ رضي الله عنه»), or null. */
export type QudsiItem = { n: number; text: string; grade: string; takhrij: string; narrator: string | null; more: QudsiMore[] }
export type QudsiDay = { day: string; m: number; n: number | null; item: QudsiItem | null; he: { ar: Hadith; tr?: Hadith } | null }

type Row = { n: number; text: string; grade: string; takhrij: string; more: string | null; page_id: number; page_num: number; url: string; he_id: string | null }

const DAY_CACHE = 'public, max-age=600, s-maxage=3600'
export const QUDSI_M: number = cfg.m
const EPOCH_DAY = Math.floor(Date.parse(`${cfg.epoch}T00:00:00Z`) / 86_400_000)
const LANGS = cfg.langs as Record<string, number[] | undefined>
/** The numbers a language understands by our reviewed «معناه» alone (HadeethEnc has no row in it). */
const M2 = (cfg as { m2?: Record<string, number[] | undefined> }).m2 ?? {}

/** Days since the epoch by the Riyadh date (negative before it). */
export const qudsiDay = (now = Date.now()) => dayIndex(now) - EPOCH_DAY
const mod = (a: number, n: number) => ((a % n) + n) % n

/** The book's number for the day: in Arabic every number in turn; in another language the next of its own list.
 *  Null where the language has none (the card is not shown). */
export function qudsiNumber(lang: string, now = Date.now(), m = QUDSI_M, langs: Record<string, number[] | undefined> = LANGS): number | null {
  if (m <= 0) return null
  const d = qudsiDay(now)
  if (lang === 'ar') return mod(d, m) + 1
  const own = langs[lang] ?? []
  return own.length ? own[mod(d, own.length)] : null
}

const parseMore = (s: string | null): QudsiMore[] => {
  if (!s) return []
  try {
    const v = JSON.parse(s)
    return Array.isArray(v) ? v.filter((x) => x && typeof x.text === 'string') : []
  } catch {
    return []
  }
}

export async function qudsiOfDay(env: Env, lang: string, now = Date.now()): Promise<QudsiDay> {
  const day = riyadhDay(now)
  const n = qudsiNumber(lang, now)
  if (n === null) return { day, m: QUDSI_M, n: null, item: null, he: null }
  const row = await env.DB.prepare('SELECT * FROM qudsi WHERE n = ?').bind(n).first<Row>()
  if (!row) return { day, m: QUDSI_M, n: null, item: null, he: null }
  const he = row.he_id ? await getHadith(env, row.he_id, lang) : null
  // outside Arabic, nothing the reader cannot understand: HadeethEnc's row in the language (the config said it has
  // one; a row D1 lacks gives no card), or «معناه» that the app reads by the HadeethEnc id
  if (lang !== 'ar' && !he?.tr?.text?.trim() && !(he && M2[lang]?.includes(n))) return { day, m: QUDSI_M, n: null, item: null, he: null }
  // the abbreviation codes are never shown (add-on 0072-add240 §2): a `more` entry keeps a takhrij only where the key has words
  const more = parseMore(row.more).map(({ takhrij, ...x }) => {
    const said = takhrij ? takhrijSaid(takhrij) : ''
    return said ? { ...x, takhrij: said } : x
  })
  const item: QudsiItem = { n: row.n, text: row.text, grade: row.grade, takhrij: qudsiTakhrij(row.takhrij, he?.ar?.attribution), narrator: narratorLine(row.text), more }
  return { day, m: QUDSI_M, n, item, he }
}

export async function handleQudsi(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (request.method !== 'GET' || url.pathname !== '/api/qudsi/today') return null
  const lang = langOf(url.searchParams.get('lang'))
  const day = await qudsiOfDay(env, lang).catch(() => ({ day: riyadhDay(), m: QUDSI_M, n: null, item: null, he: null }) satisfies QudsiDay)
  return json(day, 200, DAY_CACHE)
}
