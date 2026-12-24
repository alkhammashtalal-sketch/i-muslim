// HadeethEnc hadiths (source ب; reply 0032 B; migration 0008). Every read is by key or index (CLAUDE.md §12):
//   GET /api/hadith/:id?lang=xx        → { ar: Hadith, tr?: Hadith }  (primary key (id, lang), one batch)
//   GET /api/hadith/:id/same-topic     → { items: HadithBrief[] }     (hadith_categories by key, sahih only, ≤ 5)
//   GET /api/today?lang=xx             → { day, hadith: { ar, tr? } | null, pos?: { n, m } }  (tier 1 by (lang, tier, seq);
//                                         pos: «N من M2», its place in its own set, dayPos)
//   GET /api/today/days?n=60[&lang=xx] → { from, days: [{ day, hadith: HadithBrief | null }] }  (the same hadithOfDay
//                                         for each of the next n days: the widgets, reply 0046; with a language other
//                                         than Arabic, each hadith also carries `tr`, HadeethEnc's own row in it, for
//                                         the meaning under the Arabic in the medium widget: decision 17, decisions-1.3)
//   GET /api/hadith/:id/quiz?lang=xx   → { id, lang, questions }       (primary key (id, lang); hadith-quiz.ts)
// Texts are returned as stored, never edited (one encoding fix on the way out for Sinhala, siDisplay; decision 418). Weak, mawdu and mixed rows come back with their class, so the page shows
// their badge (rule 10, V2 §11); they are never the hadith of the day (tier 1 only).
import { benefitsHidden, incompleteHadith } from '../../shared/incomplete-hadiths'
import dayConfig from './config/hadith-day.json'
import dayExclude from './config/hadith-day-exclude.json'
import dayLangs from './config/hadith-day-langs.json'
import { readQuiz, type HadithQuiz } from './hadith-quiz'
import type { Env } from './index'
import { riyadhDay } from './lib/keys'
import { json, notFound } from './reader'

// The ten, and the 21 content languages fetched in reply 0033-add2 §2 (scripts/ingest/lib/hadeethenc-langs.mjs), and
// the later interface languages' nine (LATER there; add-on 0072-add158 §1.6: HadeethEnc taken as it is and linked;
// their rows go to next by data/processed/hadith-langs-158.sql). A language whose rows are not in D1 yet answers with
// the Arabic row alone, as a hadith without that translation does. Then six of the 16 languages with the English
// interface (add-on 0072-add216 §1, decision 235 (ب)), Fula being among the 21: their rows go to next by
// data/processed/hadith-langs-add216.sql. Then the eleven served languages HadeethEnc offers that had no row (add-on
// 0072-add269): their rows go to next by data/processed/hadith-langs-add269.sql.
export const HADITH_LANGS = [
  'ar', 'en', 'ur', 'id', 'ms', 'tr', 'fr', 'es', 'bn', 'hi',
  'fa', 'ps', 'ug', 'ku', 'zh', 'ta', 'ml', 'ff', 'ja', 'vi', 'th', 'km', 'tl', 'bs', 'sr', 'az', 'uz', 'ky', 'si', 'te', 'as',
  'de', 'so', 'sw', 'ha', 'ru', 'am', 'yo', 'pt', 'it',
  'ak', 'ln', 'mos', 'om', 'rn', 'yao',
  'gu', 'kn', 'lt', 'mk', 'nl', 'pa', 'ro', 'rw', 'sq', 'sv', 'tg',
] as const
const LANG_SET = new Set<string>(HADITH_LANGS)
const ID = /^\d{1,7}$/
const SAME_TOPIC_MAX = 5
const DAY_CACHE = 'public, max-age=600, s-maxage=3600'

type Row = {
  id: string
  lang: string
  title: string | null
  text: string
  intro: string | null
  attribution: string | null
  grade: string | null
  explanation: string | null
  hints: string | null
  words_meanings: string | null
  reference: string | null
  grade_ar: string | null
  attribution_ar: string | null
  categories: string | null
  class: string
  tier: string
  version: string | null
  // Migration 0009 (window 1): a report stopping at a Companion. Absent before it, read as false.
  mawquf?: number | boolean | null
}

export type Hadith = {
  id: string
  lang: string
  title: string | null
  text: string
  intro: string | null
  attribution: string | null
  grade: string | null
  explanation: string | null
  hints: string[]
  words: { word: string; meaning: string }[]
  reference: string | null
  categories: string[]
  class: string
  tier: string
  version: string | null
  /** A mawquf report (from a Companion, not the Prophet ﷺ): never introduced as the Prophet's saying anywhere. */
  mawquf: boolean
  url: string
}

// Every column, so a column added later (mawquf, migration 0009) is read when present and absent otherwise.
const COLS = '*'

const list = <T>(s: string | null): T[] => {
  try {
    const v = JSON.parse(s ?? '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

/** The page of the hadith on HadeethEnc, in the row's language. */
export const hadithUrl = (id: string, lang: string) => `https://hadeethenc.com/${lang}/browse/hadith/${id}`

/** Sinhala's rakaransaya, as the display needs it (decision 418; fixes-34, fix 4): one HadeethEnc Sinhala row (8265,
 *  its explanation) writes a stray zero-width joiner before the al-lakuna («න + ZWJ + ්»), which breaks the conjunct
 *  in WebKit and Chromium. The joiner is dropped there, `([ක-ෆ])ZWJ(්)` → `$1$2`: an encoding fix, not wording, as
 *  `clean()` does for data/hisn-meanings/si.json. Only on the way out, for a Sinhala row: D1 and data/processed keep
 *  the source's text letter for letter. Every HadeethEnc row reaches a screen through here (toHadith, the same-topic
 *  list, and the app's offline copy, which web/scripts/native-offline-gen.ts builds with these same functions). */
const SI_ZWJ_LAKUNA = /([\u0D9A-\u0DC6])\u200D(\u0DCA)/g
export function siDisplay(s: string, lang: string): string
export function siDisplay(s: string | null, lang: string): string | null
export function siDisplay(s: string | null, lang: string): string | null {
  return lang === 'si' && s ? s.replace(SI_ZWJ_LAKUNA, '$1$2') : s
}

export function toHadith(r: Row): Hadith {
  const si = <T extends string | null>(s: T) => siDisplay(s, r.lang) as T
  return {
    id: r.id,
    lang: r.lang,
    title: si(r.title),
    text: si(r.text),
    intro: si(r.intro),
    attribution: si(r.attribution),
    grade: si(r.grade),
    explanation: si(r.explanation),
    hints: (benefitsHidden(r.id) ? [] : list<string>(r.hints))
      .filter((h) => typeof h === 'string' && h.trim())
      .map(si),
    words: list<{ word: string; meaning: string }>(r.words_meanings)
      .filter((w) => w && typeof w.word === 'string')
      .map((w) => ({ ...w, word: si(w.word), meaning: typeof w.meaning === 'string' ? si(w.meaning) : w.meaning })),
    reference: si(r.reference),
    categories: list<string | number>(r.categories).map(String),
    class: r.class,
    tier: r.tier,
    version: r.version,
    mawquf: isMawquf(r),
    url: hadithUrl(r.id, r.lang),
  }
}

const isMawquf = (r: Pick<Row, 'mawquf'>) => r.mawquf === true || r.mawquf === 1

// Chapters that suit every reader (reply 0031-add16 §1): every HadeethEnc category under root 3 «العقيدة» or root 5
// «الفضائل والآداب», listed by scripts/index/load-hadith.mjs with the seq it numbers.
const DAY_CATEGORIES = new Set(((dayConfig as { categories?: string[] }).categories ?? []).map(String))

/** The card of the day: tier 1, the grade exactly «صحيح» as written, not mawquf, and at least one of its categories
 *  under root 3 or 5 (reply 0031-add16 §1), so a seq numbered before that rule never shows a fiqh-only hadith. */
export const dayEligible = (r: Pick<Row, 'tier' | 'grade' | 'mawquf' | 'categories'> & { id?: string }) =>
  r.tier === '1' &&
  (r.grade ?? '').trim() === 'صحيح' &&
  !isMawquf(r) &&
  !(r.id !== undefined && EXCLUDE_IDS.has(String(r.id))) &&
  list<string | number>(r.categories).some((c) => DAY_CATEGORIES.has(String(c)))

export const langOf = (v: string | null) => (v && LANG_SET.has(v) ? v : 'ar')

/** The Arabic row and, outside Arabic, the language's row (when HadeethEnc has that translation). */
export async function getHadith(env: Env, id: string, lang: string): Promise<{ ar: Hadith; tr?: Hadith } | null> {
  const stmts = [env.DB.prepare(`SELECT ${COLS} FROM hadiths WHERE id = ? AND lang = 'ar'`).bind(id)]
  if (lang !== 'ar') stmts.push(env.DB.prepare(`SELECT ${COLS} FROM hadiths WHERE id = ? AND lang = ?`).bind(id, lang))
  const res = await env.DB.batch(stmts)
  const ar = (res[0].results as Row[])[0]
  if (!ar) return null
  const tr = lang !== 'ar' ? (res[1].results as Row[])[0] : undefined
  return { ar: toHadith(ar), ...(tr ? { tr: toHadith(tr) } : {}) }
}

/** The day's index from the Riyadh date (days since 1970-01-01), so everyone sees the same hadith on the same day. */
export const dayIndex = (now = Date.now()) => Math.floor(Date.parse(`${riyadhDay(now)}T00:00:00Z`) / 86_400_000)

/** The seqs of the day's hadiths longer than one post of cards holds at the default size (add-on 0072-add115 §1: more
 *  than `max_chars` letters; every day hadith up to it goes on 18 cards with its cover and closing card in the builder's
 *  first design «المخطوطة» on the post; scripts/index/load-hadith.mjs lists them, web/e2e/v2-0072-cards-final.spec.ts
 *  measures). */
const LONG_SEQ = new Set<number>((dayConfig as { long_seq?: number[] }).long_seq ?? [])
/** The seqs of the day's hadiths whose shown wording is not the two Sahihs' (add-on 0072-add155 §4.1, rule 10;
 *  config/hadith-day-exclude.json, numbered by scripts/index/load-hadith.mjs): never the hadith of the day. */
const EXCLUDE_SEQ = new Set<number>((dayConfig as { exclude_seq?: number[] }).exclude_seq ?? [])
/** The same hadiths by id: a check that holds even if D1's seq is renumbered before this config. */
const EXCLUDE_IDS = new Set<string>(dayExclude.ids.map((x) => x.id))
/** A seq that never takes a day: too long for one post of cards, or not of the two Sahihs' wording. */
const skipSeq = (seq: number) => LONG_SEQ.has(seq) || EXCLUDE_SEQ.has(seq)

/** The day's seq: the Riyadh day index modulo N; a hadith too long for one post of cards gives its day to another,
 *  half the cycle on (the next that fits), so no two days running show the same one and every other day keeps its own. */
export function daySeq(now = Date.now(), n = Number((dayConfig as { tier1_ar?: number }).tier1_ar ?? 0)): number {
  let seq = dayIndex(now) % n
  if (!skipSeq(seq)) return seq
  seq = (seq + Math.floor(n / 2)) % n
  for (let k = 0; k < n && skipSeq(seq); k++) seq = (seq + 1) % n
  return seq
}

/** Outside Arabic (add-on 0072-add177 §2, Talal 15 November 20:44): the day's seqs the reader can understand in the
 *  language, HadeethEnc's own row with the text or our reviewed «معناه» (config/hadith-day-langs.json, written by
 *  scripts/index/hadith-day-langs.mjs), less the long and the excluded ones; in order. Empty when the config was written
 *  for another day list than hadith-day.json's (a stale file after the loader renumbered the seqs): the day then falls
 *  back to Arabic's cycle, and hadithOfDay still gives no hadith the reader cannot understand. */
const bitsOf = (b64: string | undefined): number[] => {
  const out: number[] = []
  if (!b64) return out
  const bin = atob(b64.replace(/-/g, '+').replace(/_/g, '/'))
  for (let k = 0; k < bin.length; k++) for (let j = 0; j < 8; j++) if (bin.charCodeAt(k) & (1 << j)) out.push(k * 8 + j)
  return out
}
/** Whether the config was written for this day list. */
export const dayLangsCurrent = () => dayLangs.n === Number((dayConfig as { tier1_ar?: number }).tier1_ar ?? 0)
const LANG_SEQS = new Map<string, number[]>()
export function daySeqsIn(lang: string): number[] {
  let got = LANG_SEQS.get(lang)
  if (got) return got
  got = dayLangsCurrent() ? bitsOf((dayLangs.langs as Record<string, string | undefined>)[lang]).filter((s) => s < dayLangs.n && !skipSeq(s)) : []
  LANG_SEQS.set(lang, got)
  return got
}
/** The seqs whose hadith HadeethEnc has in the language (the rest of the language's list is understood by «معناه»). */
const HUMAN_SEQS = new Map<string, Set<number>>()
export function humanSeqsIn(lang: string): Set<number> {
  let got = HUMAN_SEQS.get(lang)
  if (!got) HUMAN_SEQS.set(lang, (got = new Set(dayLangsCurrent() ? bitsOf((dayLangs.human as Record<string, string | undefined>)[lang]) : [])))
  return got
}

/** The day's seq in a language other than Arabic: the Riyadh day index modulo the number of the language's own seqs,
 *  in their order (the cycle repeats when they are few; an untranslated hadith never comes in). Null: none. */
export function daySeqIn(lang: string, now = Date.now()): number | null {
  const seqs = daySeqsIn(lang)
  return seqs.length ? seqs[dayIndex(now) % seqs.length] : null
}

/** The Arabic day list: every seq of hadith-day.json less the long and the excluded ones, in order. */
const AR_SEQS = new Map<number, number[]>()
export function daySeqsAr(n = Number((dayConfig as { tier1_ar?: number }).tier1_ar ?? 0)): number[] {
  let got = AR_SEQS.get(n)
  if (!got) AR_SEQS.set(n, (got = Array.from({ length: n }, (_, s) => s).filter((s) => !skipSeq(s))))
  return got
}

/** «N من M2» (add-on 0072-add217 §2, add-on 0072-add218 §2): the day's hadith's place in the set it is drawn from, and
 *  that set's size. In Arabic the seqs that can take a day (daySeq; a long one's day goes to another, which then
 *  keeps its own number); in another language its own list (daySeqIn). Null when there is no list. */
export function dayPos(lang: string, now = Date.now()): { n: number; m: number } | null {
  const own = lang === 'ar' ? [] : daySeqsIn(lang)
  if (own.length) return { n: (dayIndex(now) % own.length) + 1, m: own.length }
  const n = Number((dayConfig as { tier1_ar?: number }).tier1_ar ?? 0)
  if (!n) return null
  const seqs = daySeqsAr(n)
  const at = seqs.indexOf(daySeq(now, n))
  return at >= 0 ? { n: at + 1, m: seqs.length } : null
}

/** The hadith of the day: tier 1 (agreed upon, or narrated by al-Bukhari or Muslim, and sahih) from the chapters of
 *  creed or virtues and manners (reply 0031-add16 §1), by seq; never one longer than one post of cards (daySeq).
 *  Outside Arabic, only one the reader can understand in the language (daySeqIn, add-on 0072-add177 §2): with
 *  HadeethEnc's row in it from D1 (a row the config counts but D1 lacks gives no hadith, never the Arabic alone), or,
 *  without one, a hadith whose reviewed «معناه» is published (the app shows it under the Arabic). */
export async function hadithOfDay(env: Env, lang: string, now = Date.now()): Promise<{ ar: Hadith; tr?: Hadith } | null> {
  const n = Number((dayConfig as { tier1_ar?: number }).tier1_ar ?? 0)
  if (!n) return null
  const own = lang === 'ar' ? null : daySeqIn(lang, now)
  // a language with no list (none in the config, or the config stale): Arabic's cycle, checked below
  const seq = own ?? daySeq(now, n)
  const pair = await hadithAtSeq(env, seq, lang)
  if (!pair || lang === 'ar' || pair.tr?.text?.trim()) return pair
  return own !== null && !humanSeqsIn(lang).has(own) ? pair : null
}

async function hadithAtSeq(env: Env, seq: number, lang: string): Promise<{ ar: Hadith; tr?: Hadith } | null> {
  const row = await env.DB.prepare(`SELECT * FROM hadiths WHERE lang = 'ar' AND tier = '1' AND seq = ?`).bind(seq).first<Row>()
  // The card takes a grade of exactly «صحيح» (no partial or multiple grade), never a mawquf report (reply 0031-add14
  // §2), and only a hadith under root 3 or 5 (reply 0031-add16 §1). The loader numbers only such rows; this check holds
  // even before D1's seq is renumbered (the day then shows the ayah alone).
  if (!row || !dayEligible(row) || incompleteHadith(row.id)) return null
  return getHadith(env, row.id, lang)
}

export type HadithBrief = { id: string; text: string; grade: string | null; attribution: string | null; tr?: { lang: string; text: string } }

/** Sahih hadiths sharing a category with this one (HadeethEnc's own chapters), labelled «أحاديث صحيحة في الموضوع
 *  نفسه» by the page; never chosen by a model. Reads: one row, then the categories by key, then the rows by key.
 *  Outside Arabic (add-on 0072-add177 §2), each with HadeethEnc's own text in the language where it has one (`tr`, the
 *  rows read by primary key), so the page lists the translated first and the others apart. */
export async function sameTopic(env: Env, id: string, lang = 'ar'): Promise<HadithBrief[]> {
  const self = await env.DB.prepare(`SELECT categories FROM hadiths WHERE id = ? AND lang = 'ar'`).bind(id).first<{ categories: string | null }>()
  const cats = list<string | number>(self?.categories ?? null).map(String).slice(0, 4)
  if (!cats.length) return []
  const res = await env.DB.batch(
    cats.map((c) => env.DB.prepare(`SELECT id FROM hadith_categories WHERE category = ? AND tier IN ('1', '2') AND id <> ? LIMIT ${SAME_TOPIC_MAX}`).bind(c, id)),
  )
  const ids = [...new Set(res.flatMap((r) => (r.results as { id: string }[]).map((x) => x.id)))].slice(0, SAME_TOPIC_MAX)
  if (!ids.length) return []
  const rows = await env.DB.batch(ids.map((x) => env.DB.prepare(`SELECT * FROM hadiths WHERE id = ? AND lang = 'ar'`).bind(x)))
  const items: HadithBrief[] = rows
    .map((r) => (r.results as (Row & HadithBrief)[])[0])
    .filter((r) => r && r.class === 'sahih' && !isMawquf(r) && !incompleteHadith(r.id))
    .map(({ id: i, text, grade, attribution }) => ({ id: i, text, grade, attribution }))
  if (lang === 'ar' || !items.length) return items
  const trs = await env.DB.batch(items.map((x) => env.DB.prepare(`SELECT text FROM hadiths WHERE id = ? AND lang = ?`).bind(x.id, lang)))
  return items.map((x, k) => {
    const t = (trs[k].results as { text: string | null }[])[0]?.text
    return t && t.trim() ? { ...x, tr: { lang, text: siDisplay(t, lang) } } : x
  })
}

/** Graded as accepted and shown: tier 1–3 and a class the page does not mark as weak (web isWeak). */
export const shownRow = (r: Pick<Row, 'tier' | 'class'> | undefined) => !!r && ['1', '2', '3'].includes(r.tier) && !['mixed', 'weak', 'mawdu'].includes(r.class)

/** «تأكد من فهمك» (reply 0033 §أ2): the stored questions of the row in this language, read by its primary key, with
 *  the Arabic row's grade by its key in the same batch (one statement in Arabic). `*` so a database without migration
 *  0013 answers «no questions» instead of failing. A hadith weak, mawdu or mixed in its Arabic row (whose grade the
 *  page shows) or in its row in this language has none: the loader stores none, and this check holds whatever is
 *  stored (65065 is weak in Arabic and sahih in its English row). */
export async function getQuiz(env: Env, id: string, lang: string): Promise<HadithQuiz> {
  const stmts = [env.DB.prepare(`SELECT * FROM hadiths WHERE id = ? AND lang = ?`).bind(id, lang)]
  if (lang !== 'ar') stmts.push(env.DB.prepare(`SELECT tier, class FROM hadiths WHERE id = ? AND lang = 'ar'`).bind(id))
  const res = await env.DB.batch(stmts)
  const row = (res[0].results as (Row & { quiz?: string | null })[])[0]
  const ar = lang !== 'ar' ? (res[1].results as Pick<Row, 'tier' | 'class'>[])[0] : row
  if (!row || !shownRow(row) || !shownRow(ar)) return { id, lang, questions: [] }
  return { id, lang, questions: readQuiz(id, toHadith(row).hints, row.quiz) }
}

export async function handleHadith(request: Request, env: Env, url: URL): Promise<Response | null> {
  if (request.method !== 'GET') return null
  const p = url.pathname
  const lang = langOf(url.searchParams.get('lang'))
  if (p === '/api/today') {
    const hadith = await hadithOfDay(env, lang).catch(() => null)
    // its number in its own set, «N من M2» on the card (add-on 0072-add217 §2); absent with no hadith
    const pos = hadith ? dayPos(lang) : null
    return json({ day: riyadhDay(), hadith, ...(pos ? { pos } : {}) }, 200, DAY_CACHE)
  }
  if (p === '/api/today/days') {
    // The widgets show the hadith of each day while the app stays closed (reply 0046): the same function as the day card,
    // for today and the next days. Two reads by key a day (the seq row, then the hadith), at most 60 days.
    const n = Math.min(60, Math.max(1, Number(url.searchParams.get('n')) || 60))
    const now = Date.now()
    const days = await Promise.all(
      Array.from({ length: n }, async (_, k) => {
        const at = now + k * 86_400_000
        const h = await hadithOfDay(env, lang, at).catch(() => null)
        // HadeethEnc's own row in the reader's language (never a machine translation), only where it has the text
        const tr = h?.tr && lang !== 'ar' && h.tr.text?.trim() ? { tr: { lang: h.tr.lang, text: h.tr.text } } : {}
        // outside Arabic the widgets show a hadith only with that row (add-on 0072-add177 §2): a day understood by
        // «معناه» alone gives them none, never the Arabic alone (the fields as before; only fewer hadiths)
        const brief: HadithBrief | null = h && (lang === 'ar' || 'tr' in tr) ? { id: h.ar.id, text: h.ar.text, grade: h.ar.grade, attribution: h.ar.attribution, ...tr } : null
        return { day: riyadhDay(at), hadith: brief }
      }),
    )
    return json({ from: riyadhDay(now), days }, 200, DAY_CACHE)
  }
  const same = p.match(/^\/api\/hadith\/([^/]+)\/same-topic$/)
  if (same) {
    if (!ID.test(same[1])) return notFound()
    return json({ items: await sameTopic(env, same[1], lang) })
  }
  const quiz = p.match(/^\/api\/hadith\/([^/]+)\/quiz$/)
  if (quiz) {
    if (!ID.test(quiz[1])) return notFound()
    const q = await getQuiz(env, quiz[1], lang)
    // No questions (no row, no benefits, or the column not loaded yet): cached briefly, so they show once loaded.
    return q.questions.length ? json(q) : json(q, 200, DAY_CACHE)
  }
  const one = p.match(/^\/api\/hadith\/([^/]+)$/)
  if (one) {
    if (!ID.test(one[1])) return notFound()
    const h = await getHadith(env, one[1], lang)
    return h ? json(h) : notFound()
  }
  return null
}
